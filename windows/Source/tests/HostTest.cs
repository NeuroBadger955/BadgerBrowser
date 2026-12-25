// Contract test: compile Resources.cs against these small in-memory stand-ins.
// Never include this file in the Windows application.
#pragma warning disable CS0649
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
namespace System.Windows.Forms {
    public sealed class Timer{
        public bool Enabled;
        public int Interval;
        public void Start()=>Enabled=true;
        public void Stop()=>Enabled=false;
    }
}
namespace Microsoft.Web.WebView2.Core {
    enum CoreWebView2WebResourceRequestSourceKinds { Document=1, SharedWorker=2, ServiceWorker=4 }
    enum CoreWebView2WebResourceContext { All, Document, Image }
    class TestHeaders:Dictionary<string,string>{
        public bool Contains(string name)=>ContainsKey(name);
        public string GetHeader(string name)=>this[name];
    }
    class CoreWebView2WebResourceRequest {
        public string Uri;
        public TestHeaders Headers=new TestHeaders();
    }
    class CoreWebView2WebResourceRequestedEventArgs{
        public CoreWebView2WebResourceRequestSourceKinds RequestedSourceKind;
        public CoreWebView2WebResourceContext ResourceContext=CoreWebView2WebResourceContext.Image;
        public CoreWebView2WebResourceRequest Request=new CoreWebView2WebResourceRequest();
        public object Response;
    }
    class FakeCore {
        public bool IsDocumentPlayingAudio,CanGoBack,CanGoForward;
        public string Verdict="true";
        public Action OnCheck;
        public CoreWebView2WebResourceRequestSourceKinds Kinds;
        public void AddWebResourceRequestedFilter(string f,CoreWebView2WebResourceContext c,CoreWebView2WebResourceRequestSourceKinds k)=>Kinds|=k;
        public void RemoveWebResourceRequestedFilter(string f,CoreWebView2WebResourceContext c,CoreWebView2WebResourceRequestSourceKinds k)=>Kinds&=~k;
        public Task<string> ExecuteScriptAsync(string x){
            if(x==BadgerBrowser.Browser.MayRelease)OnCheck?.Invoke();
            return Task.FromResult(Verdict);
        }
        public Task<bool> TrySuspendAsync()=>Task.FromResult(true);
        public object CreateWebResourceResponse(object x,int code,string label,string headers)=>code;
        public Entry[] GetProcessInfos()=>Array.Empty<Entry>();
        public class Entry{public int ProcessId;}
    }
}
namespace BadgerBrowser {
    sealed class Page {
        public FakeCore Core=new FakeCore();
        public object View=new object();
        public bool Invalid,Filter,Styled,PendingSleep,Sleep,Busy,Media,Video,Awake,Shown,Checking,Stable=true,FirstOnly=true;
        public int Id,Blocked,Jobs;
        public string Site,Main,Initial,Dest;
        public DateTime Inactive,Retry;
        public ulong Navigation=1;
    }
    sealed class Command {public string text="",rules="";public bool enabled=true,cosmetic=true;}
    sealed partial class Browser {
        readonly FakeCore engine=new FakeCore();
        readonly Dictionary<int,Page> pages=new Dictionary<int,Page>();
        readonly List<JsonElement> events=new List<JsonElement>();
        bool stopping,cleaning;
        int active=12,minutes=5;
        bool Live(Page p)=>!stopping&&!p.Invalid&&pages.ContainsKey(p.Id);
        void DisposePage(Page p){
            p.Invalid=true;changedShield.Remove(p);pages.Remove(p.Id);p.View=null;
            if(p==workerOwner){workerOwner=null;WorkerListener();}
        }
        void Post(object o)=>events.Add(JsonSerializer.SerializeToElement(o));
        void State(Page p){}
        void Wake(Page p){p.Sleep=false;}
        void Setup(){
            for(int i=1;i<=12;i++){
                var host="news"+i+".test";var url="https://"+host+"/";
                pages[i]=new Page{Id=i,Site=host,Main=url,Initial=url,Dest=url,Sleep=i!=12,Inactive=DateTime.UtcNow.AddSeconds(-120+i)};
            }
            UpdateShield(new Command());
        }
        static void Require(bool x,string reason){if(!x)throw new Exception(reason);}
        async Task Tick(){
            Trim(false);
            for(int i=0;i<200&&trimming;i++)await Task.Delay(10);
            Require(!trimming,"Trim did not complete");
        }
        async Task<JsonElement[]> Plan(){
            Setup();
            await Tick();Require(pages.Count==12,"Cap disabled by default");
            cap=4;
            await Tick();Require(pages.Count==8,"One batch");
            await Tick();await Tick();
            Require(pages.Keys.OrderBy(i=>i).SequenceEqual(new[]{9,10,11,12}),"LRU or cap");
            Require(pages.Values.Count(p=>(p.Core.Kinds&Workers)!=0)==1,"Worker listener transfer");
            var list=events.Where(x=>x.GetProperty("type").GetString()=="released").ToArray();
            Require(list.Length==8,"Release messages");
            return list;
        }
        async Task Safeguards(){
            Setup();cap=4;
            pages[1].Awake=true;pages[2].Media=true;pages[3].Jobs=1;pages[4].Core.IsDocumentPlayingAudio=true;
            pages[5].Core.CanGoBack=true;pages[6].Initial+="redirect";
            pages[7].Core.Verdict="false";pages[8].Core.OnCheck=()=>pages[8].Navigation++;
            pages[9].FirstOnly=false;pages[10].Inactive=DateTime.UtcNow;pages[11].Busy=true;
            await Tick();Require(pages.Count==12,"Unsafe tab discarded");
            Require(pages[7].Sleep&&pages[8].Sleep,"Sleep after veto");
        }
        void Network(){
            Setup();
            Require(pages.Values.Count(p=>(p.Core.Kinds&Workers)!=0)==1,"Duplicate listener");
            var e=new CoreWebView2WebResourceRequestedEventArgs{RequestedSourceKind=CoreWebView2WebResourceRequestSourceKinds.Document};
            e.Request.Uri="https://ads.doubleclick.net/banner";
            CheckRequest(pages[1],e);Require((int)e.Response==403&&pages[1].Blocked==1&&blocked==1,"Ad request");
            e.Response=null;e.Request.Uri="https://news1.test/img.jpg";
            CheckRequest(pages[1],e);Require(e.Response==null,"Article");
            e.Request.Uri="https://ads.doubleclick.net/banner";
            UpdateShield(new Command{text="news1.test"});
            CheckRequest(pages[1],e);Require(e.Response==null,"Exception");
            e.RequestedSourceKind=CoreWebView2WebResourceRequestSourceKinds.ServiceWorker;
            e.Request.Headers["Origin"]="https://news1.test/";
            CheckRequest(workerOwner,e);Require(e.Response==null,"Worker exception");
            e.Request.Headers["Origin"]="https://news2.test/";
            CheckRequest(workerOwner,e);Require((int)e.Response==403&&blocked==2&&workerOwner.Blocked==1,"Worker counts");
            UpdateShield(new Command{enabled=false});
            Require(pages.Values.All(p=>p.Core.Kinds==0),"Disabled listeners");
            UpdateShield(new Command{rules="myads.test"});
            e.RequestedSourceKind=CoreWebView2WebResourceRequestSourceKinds.Document;
            e.Response=null;e.Request.Uri="https://a.myads.test/ad";
            CheckRequest(pages[1],e);Require((int)e.Response==403,"Personal list");
        }
        static async Task Main(string[] args){
            var events=await new Browser().Plan();
            new Browser().Network();
            await new Browser().Safeguards();
            if(args.Length>0&&args[0]=="--plan"){
                var json=JsonSerializer.Serialize(events);
                if(args.Length>1)System.IO.File.WriteAllText(args[1],json);else Console.WriteLine(json);
                return;
            }
            Console.WriteLine("Resource policy, safeguards, document and worker tests OK (mock host)");
            ShieldTest.Main(args);
        }
    }
}

