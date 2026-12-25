using System;
using System.IO;
using System.Diagnostics;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
namespace BadgerBrowser {
    sealed partial class Browser {
        readonly Shield shield=new Shield();
        readonly System.Windows.Forms.Timer blockTimer=new System.Windows.Forms.Timer{Interval=450};
        readonly HashSet<Page> changedShield=new HashSet<Page>();
        int cap, evicted;
        // Only one WebView in the site profile may listen for shared requests.
        Page workerOwner;
        const CoreWebView2WebResourceRequestSourceKinds Workers =
            CoreWebView2WebResourceRequestSourceKinds.SharedWorker | CoreWebView2WebResourceRequestSourceKinds.ServiceWorker;
        const string NetFilter="http*://*";
        bool trimming,reading;
        long blocked;
        static string[] Lines(string s)=>(s??"").Split(new[]{'\r','\n'},StringSplitOptions.RemoveEmptyEntries);
        void Status(Page p=null){
            Post(new {type="shield",id=p?.Id??0, count=p?.Blocked??0, total=blocked,
              entries=shield.Extra.Count, personal=shield.Personal.Count, built=shield.Builtin.Count,
              available=p==null||p.Filter});
        }
        void FlushShield(){
            blockTimer.Stop();
            if(changedShield.Count==0)Status();
            foreach(var p in changedShield)if(Live(p))Status(p);
            changedShield.Clear();
        }
        void UpdateShield(Command m){
            shield.Enabled=m.enabled;shield.Cosmetic=m.cosmetic;
            shield.Exceptions.Clear();
            foreach(var line in Lines(m.text).Take(500))shield.Exceptions.Add(line);
            shield.Personal=new DomainTable(System.Text.Encoding.ASCII.GetBytes((m.rules??"").Substring(0,Math.Min(m.rules?.Length??0,65536))));
            foreach(var p in pages.Values){
                if(p.View==null)continue;
                Listen(p);
                if(!p.Sleep&&!p.PendingSleep)StylePage(p);
                Status(p);
            }
            WorkerListener();
            Status();
        }
        void Listen(Page p){
            if(p.Filter==shield.Enabled)return;
            try{
                if(shield.Enabled)p.Core.AddWebResourceRequestedFilter(NetFilter,CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.Document);
                else p.Core.RemoveWebResourceRequestedFilter(NetFilter,CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.Document);
                p.Filter=shield.Enabled;
            }catch(Exception){p.Filter=false;}
        }
        void WorkerListener(){
            if(stopping||cleaning)return;
            if(!shield.Enabled){
                if(workerOwner==null)return;
                try{
                    workerOwner.Core.RemoveWebResourceRequestedFilter(NetFilter,CoreWebView2WebResourceContext.All,Workers);
                    workerOwner=null;
                }catch(Exception){}
                return;
            }
            if(workerOwner!=null)return;
            foreach(var p in pages.Values){
                if(p.View==null||!p.Filter||p.Invalid)continue;
                try{
                    p.Core.AddWebResourceRequestedFilter(NetFilter,CoreWebView2WebResourceContext.All,Workers);
                    workerOwner=p;break;
                }catch(Exception){}
            }
        }
        static string WorkerSite(CoreWebView2WebResourceRequest request){
            var h=request.Headers;
            if(h.Contains("Origin")){
                var origin=Shield.Site(h.GetHeader("Origin"));
                if(origin.Length>0)return origin;
            }
            return h.Contains("Referer")?Shield.Site(h.GetHeader("Referer")):"";
        }
        void CheckRequest(Page p,CoreWebView2WebResourceRequestedEventArgs e){
            if(p.Invalid||stopping||!shield.Enabled)return;
            try{
                bool shared=p==workerOwner&&(e.RequestedSourceKind&Workers)!=0;
                if(!shared&&!shield.Active(p.Site))return;
                var request=e.Request;
                string site=p.Site;
                if(shared){
                    // A worker may outlive its tab. Do not attribute its requests to the listener.
                    site=WorkerSite(request);
                    if(site.Length==0){
                        if(shield.Exceptions.Count!=0)return;
                        site="-";
                    }
                }
                bool doc=e.ResourceContext==CoreWebView2WebResourceContext.Document;
                if(!shield.Block(request.Uri,site,shared?"":p.Main,doc))return;
                e.Response=engine.CreateWebResourceResponse(null,403,"Blocked","Cache-Control: no-store\r\nContent-Type: text/plain\r\nContent-Length: 0");
                blocked++;
                if(!shared){p.Blocked++;changedShield.Add(p);}
                if(!blockTimer.Enabled)blockTimer.Start();
            }catch(Exception){ /* Fail open if the controller or request has gone away. */ }
        }
        async void StylePage(Page p){
            if(!Live(p)||p.View==null||p.Sleep||p.PendingSleep)return;
            bool apply=shield.Active(p.Site)&&shield.Cosmetic;
            if(p.Styled==apply)return;
            p.Styled=apply;
            try{await p.Core.ExecuteScriptAsync(apply?Shield.HideScript:Shield.ShowScript);}catch(Exception){}
        }
        // Counter layout for the x64 build. Private working set is available on updated Windows builds.
        [StructLayout(LayoutKind.Sequential)]
        struct Counters {
            public uint Size,Faults;
            public ulong Peak,Working,PoolA,PoolB,PoolC,PoolD,PageFile,PageFilePeak,Commit,Resident,Shared;
        }
        [DllImport("psapi.dll", SetLastError=true)] static extern bool GetProcessMemoryInfo(IntPtr h,ref Counters c,uint size);
        static long[] ReadGroup(int[] ids){
            long resident=0,commit=0,read=0,exact=0;
            foreach(var id in ids){
                try{
                    using(var proc=Process.GetProcessById(id)){
                        var counters=new Counters{Size=(uint)Marshal.SizeOf(typeof(Counters))};
                        long bytes=proc.PrivateMemorySize64;
                        try{
                            if(GetProcessMemoryInfo(proc.Handle,ref counters,counters.Size)&&counters.Resident>0){
                                resident+=(long)counters.Resident;exact++;
                            }
                        }catch(Exception){}
                        read++;commit+=bytes;
                    }
                }catch(Exception){}
            }
            return new long[]{exact==read&&read>0?resident:-1,commit,read};
        }
        async void MemorySnapshot(){
            if(reading||stopping)return;
            reading=true;
            try{
                var ids=new HashSet<int>();
                using(var app=Process.GetCurrentProcess())ids.Add(app.Id);
                foreach(var item in engine.GetProcessInfos())ids.Add(item.ProcessId);
                int engines=pages.Count(pair=>pair.Value.View!=null);
                var measured=await Task.Run(()=>ReadGroup(ids.ToArray()));
                Post(new {type="memory",resident=measured[0],commit=measured[1],read=measured[2],all=ids.Count,views=engines,evicted});
            }catch(Exception){Post(new {type="memory",error=true});}
            finally{reading=false;}
        }
        bool Candidate(Page p,bool manual){
            return Live(p)&&p.Id!=active&&p.View!=null&&!p.Busy&&!p.PendingSleep&&!p.Media&&!p.Video&&!p.Awake&&p.Jobs==0
                &&!p.Shown&&p.Stable&&p.FirstOnly&&p.Initial==p.Dest
                &&(manual||((DateTime.UtcNow-p.Inactive).TotalSeconds>=60&&DateTime.UtcNow>=p.Retry))
                &&!p.Core.IsDocumentPlayingAudio&&!p.Core.CanGoBack&&!p.Core.CanGoForward;
        }
        // A narrow, opt-in discard policy. No form values or page content are returned.
        internal const string MayRelease=@"(()=>document.readyState==='complete'&&!document.querySelector(
           'textarea,input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=search]),[contenteditable]:not([contenteditable=false]),[role=textbox],iframe,object,embed,canvas,video,audio'
        )&&![...document.querySelectorAll('input[type=search]')].some(x=>x.value.length)&&!window.onbeforeunload)()";
        async void Trim(bool manual){
            if(stopping||(!manual&&(cap==0||pages.Count<=cap)))return;
            if(trimming){if(manual)Post(new {type="trimmed",count=-2});return;}
            trimming=true;
            int freed=0;
            try{
                foreach(var p in pages.Values.OrderBy(t=>t.Inactive).ToArray()){
                    if(stopping||cleaning||(!manual&&(cap==0||pages.Count<=cap||freed>=4)))break;
                    bool wasSleeping=false;
                    try{
                        if(!Candidate(p,manual))continue;
                        var nav=p.Navigation;
                        wasSleeping=p.Sleep;
                        if(wasSleeping)Wake(p);
                        p.Checking=true;
                        var result=p.Core.ExecuteScriptAsync(MayRelease);
                        if(await Task.WhenAny(result,Task.Delay(950))!=result||await result!="true")continue;
                        if(stopping||cleaning||!Candidate(p,manual)||nav!=p.Navigation||(!manual&&(cap==0||pages.Count<=cap)))continue;
                        DisposePage(p);evicted++;freed++;
                        Post(new {type="released",id=p.Id,url=p.Dest});
                        await Task.Yield();
                    }catch(Exception){}finally{
                        p.Checking=false;
                        if(!stopping&&Live(p)){
                            p.Retry=DateTime.UtcNow.AddMinutes(5);
                            if(wasSleeping&&p.Id!=active&&!p.Awake&&minutes>0)SuspendOne(p,false);
                        }
                    }
                }
            }finally{
                trimming=false;
                if(manual&&!stopping){
                    Post(new {type="trimmed",count=freed});
                    await Task.Delay(1500);MemorySnapshot();
                }
            }
        }
        async void SuspendOne(Page p,bool force){
            if(!Live(p)||p.Id==active||p.View==null||p.Busy||p.Sleep||p.PendingSleep||p.Checking||p.Media||p.Awake||p.Jobs>0)return;
            try{
                if(p.Shown||p.Core.IsDocumentPlayingAudio)return;
                p.PendingSleep=true;
                bool slept=await p.Core.TrySuspendAsync();
                if(!Live(p))return;
                p.Sleep=slept;
                if(p.Id==active||p.Awake||p.Jobs>0||p.Core.IsDocumentPlayingAudio||(!force&&minutes==0))Wake(p);
                State(p);
            }catch(Exception){}finally{p.PendingSleep=false;if(Live(p)&&!p.Sleep)StylePage(p);}
        }
    }
}
