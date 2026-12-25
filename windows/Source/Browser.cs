using System;
using System.IO;
using System.Text;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Diagnostics;
using System.Globalization;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

[assembly: AssemblyTitle("BadgerBrowser")]
[assembly: AssemblyProduct("BadgerBrowser")]
[assembly: AssemblyVersion("0.7.0.0")]
[assembly: AssemblyFileVersion("0.7.0.0")]

namespace BadgerBrowser {
    static class Program {
        [STAThread]
        static void Main() {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using(var gate=new System.Threading.Mutex(true,@"Local\BadgerBrowser.User.01",out bool primary)) {
                if(!primary){
                    MessageBox.Show("BadgerBrowser уже запущен. Переключитесь на его окно через Alt+Tab.","BadgerBrowser");
                    return;
                }
                try { Application.Run(new Browser()); }
                catch(Exception ex){ MessageBox.Show("Не удалось запустить BadgerBrowser. Распакуйте архив целиком.\n\n"+ex.Message,"BadgerBrowser"); }
            }
        }
    }

    sealed class Command {
        public string cmd {get;set;}
        public string url {get;set;}
        public string text {get;set;}
        public int id {get;set;}
        public int cap {get;set;}
        public bool cosmetic {get;set;}
        public string rules {get;set;}
        public int minutes {get;set;}
        public int job {get;set;}
        public int zoom {get;set;}
        public int x {get;set;}
        public int y {get;set;}
        public int right {get;set;}
        public int width {get;set;}
        public int height {get;set;}
        public bool enabled {get;set;}
    }

    sealed class Page {
        public int Id, Jobs, Blocked;
        public bool Stable,Checking,Filter,Styled,FirstOnly=true;
        public string Site="",Main="";
        public DateTime Retry;
        public CoreWebView2Controller View;
        public CoreWebView2 Core => View?.CoreWebView2;
        public DateTime Inactive=DateTime.UtcNow;
        public bool Busy, Sleep, PendingSleep, Media, Invalid, Awake, Video;
        public string Dest="", Initial="";
        public ulong Navigation;
        public bool Queued, Shown, LoadingIcon, IconDirty;
        public Rectangle LastBounds;
        public string LastState;
    }

    sealed partial class Browser : Form {
        const string Origin="https://badger-ui.invalid/";
        const string Entry=Origin+"index.html";
        const string GetRuntime="https://developer.microsoft.com/microsoft-edge/webview2/#download";
        readonly Panel frame=new Panel(), surface=new Panel();
        readonly Dictionary<int,CoreWebView2DownloadOperation> transfers=new Dictionary<int,CoreWebView2DownloadOperation>();
        readonly Timer timer=new Timer { Interval=15000 };
        readonly Dictionary<int,Page> pages=new Dictionary<int,Page>();
        readonly JavaScriptSerializer json=new JavaScriptSerializer {MaxJsonLength=12*1024*1024, RecursionLimit=10};
        readonly Color dark=Color.FromArgb(15,15,20);
        Bitmap bootMark;
        Rectangle flyout=Rectangle.Empty,clippedBounds=Rectangle.Empty;
        readonly Label notice=new Label();
        readonly Timer noticeTimer=new Timer {Interval=3400};
        CoreWebView2Environment engine;
        CoreWebView2Controller shell;
        int active, minutes=5, zoom=100, left=56, top=99, right,job;
        bool modal,stopping,ready,cleaning,full,intro;
        int slideWidth;
        Rectangle normal, lastShellBounds;
        Size shapedSize;
        int shapedDpi;
        bool? shellVisible, lastMaximized;
        FormWindowState previous;
        DateTime dragged;
        Point dragpoint;
        bool Max => WindowState==FormWindowState.Maximized;
        bool Min => WindowState==FormWindowState.Minimized;
        Page Current => pages.TryGetValue(active,out var value)?value:null;
        bool Live(Page p)=> !stopping && !p.Invalid && pages.TryGetValue(p.Id,out var tab) && tab==p;

        [DllImport("user32.dll")] static extern bool ReleaseCapture();
        [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr handle,int msg,IntPtr wp,IntPtr lp);
        [DllImport("user32.dll")] static extern short GetKeyState(int key);
        protected override CreateParams CreateParams {
            get {
                var cp=base.CreateParams;
                cp.Style|=0x20000 | 0x10000 | 0x80000; // WS_MINIMIZEBOX, WS_MAXIMIZEBOX, WS_SYSMENU
                return cp;
            }
        }
        public Browser(){
            Text="BadgerBrowser";
            Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            BackColor=frame.BackColor=surface.BackColor=dark;
            AutoScaleMode=AutoScaleMode.None;
            FormBorderStyle=FormBorderStyle.None;
            StartPosition=FormStartPosition.CenterScreen;
            Rectangle work=Screen.FromPoint(Cursor.Position).WorkingArea;
            MinimumSize=new Size(Math.Min(work.Width,850),Math.Min(work.Height,520));
            Size=new Size(Math.Min(1440,(int)(work.Width*.91)),Math.Min(900,(int)(work.Height*.92)));
            MaximizedBounds=work;
            surface.Visible=false;
            // Same pixels and center as the first HTML frame, before WebView2 is ready.
            using(var data=typeof(Browser).Assembly.GetManifestResourceStream("ui.mark.png"))
            using(var original=Image.FromStream(data))bootMark=new Bitmap(original);
            frame.Paint+=(s,e)=>{
                if(ready||bootMark==null)return;
                int side=Math.Max(32,DeviceDpi*88/96);
                int x=frame.ClientSize.Width/2,y=frame.ClientSize.Height/2;
                e.Graphics.DrawImage(bootMark,x-side/2,y-side/2,side,side);
            };
            notice.BackColor=Color.FromArgb(27,46,57);
            notice.ForeColor=Color.White;
            notice.Font=new Font("Segoe UI",10);
            notice.Padding=new Padding(17,10,17,10);
            notice.AutoSize=true;
            notice.Visible=false;
            Controls.Add(frame);Controls.Add(surface);Controls.Add(notice);
            surface.BringToFront();notice.BringToFront();
            noticeTimer.Tick+=(s,e)=>{noticeTimer.Stop();notice.Visible=false;};
            Shown+=Initialize;
            Activated+=(s,e)=>{if(ready)Post(new {type="activity",enabled=true});};
            Deactivate+=(s,e)=>{if(ready)Post(new {type="activity",enabled=false});};
            Resize+=(s,e)=>Reflow();
            DpiChanged+=(s,e)=>Later(Reflow);
            Move+=(s,e)=>{
                if(stopping||shell==null||Min)return;
                shell.NotifyParentWindowPositionChanged();
                Current?.View?.NotifyParentWindowPositionChanged();
            };
            blockTimer.Tick+=(s,e)=>FlushShield();
            timer.Tick+=(s,e)=>{Trim(false);SuspendInactive(false);};
            FormClosing+=(s,e)=>{
                if(stopping)return;
                if(pages.Values.Any(p=>p.Jobs>0)&&MessageBox.Show(this,"Загрузка ещё идёт. Закрыть браузер и прервать её?","BadgerBrowser",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes){
                    e.Cancel=true;return;
                }
                stopping=true;bootMark?.Dispose();bootMark=null;blockTimer.Stop();blockTimer.Dispose();timer.Stop();noticeTimer.Stop();
                foreach(var p in pages.Values.ToArray())DisposePage(p);
                shell?.Close();shell=null;timer.Dispose();noticeTimer.Dispose();
            };
        }
        protected override void WndProc(ref Message m){
            if(m.Msg==0x84 && WindowState==FormWindowState.Normal && !full){ // WM_NCHITTEST
                var q=PointToClient(Cursor.Position);int edge=Border;
                bool l=q.X<edge,r=q.X>=Width-edge,u=q.Y<edge,b=q.Y>=Height-edge;
                int hit=u?(l?13:r?14:12):b?(l?16:r?17:15):l?10:r?11:0;
                if(hit!=0){m.Result=(IntPtr)hit;return;}
            }
            base.WndProc(ref m);
        }
        int Border => Max||full?0:Math.Max(4,DeviceDpi*4/96);
        void Later(Action a){
            if(stopping||IsDisposed||!IsHandleCreated)return;
            BeginInvoke(new Action(()=>{if(!stopping)a();}));
        }
        void ShowNotice(string text){
            notice.Text=text;
            notice.MaximumSize=new Size(Math.Max(200,Width-80),0);
            notice.Location=new Point((Width-notice.PreferredWidth)/2,Math.Max(0,Height-notice.PreferredHeight-38));
            notice.Visible=true;notice.BringToFront();noticeTimer.Stop();noticeTimer.Start();
        }
        void ToggleMax(){
            if(full){Fullscreen(false);return;}
            if(Max)WindowState=FormWindowState.Normal;
            else{
                var screen=Screen.FromHandle(Handle);
                var w=screen.WorkingArea;
                MaximizedBounds=new Rectangle(w.Left-screen.Bounds.Left,w.Top-screen.Bounds.Top,w.Width,w.Height);
                WindowState=FormWindowState.Maximized;
            }
            Reflow();
        }
        void Fullscreen(bool on){
            if(on==full||(on&&Current?.View==null)){if(on&&!full)ShowNotice("Сначала откройте сайт");return;}
            var screen=Screen.FromHandle(Handle);
            full=on;
            if(full){
                previous=WindowState;normal=Max?RestoreBounds:Bounds;WindowState=FormWindowState.Normal;
                Bounds=screen.Bounds;ShowNotice("Чтобы выйти из полноэкранного режима, нажмите F11 или Esc");
            }else{
                Bounds=normal;
                if(previous==FormWindowState.Maximized)ToggleMax();
            }
            Reflow();
        }
        // Apply a real HWND region, including the native site surface, only in restored mode.
        void WindowCorners(){
            if(Min)return;
            var wanted=Max||full?Size.Empty:Size;
            if(shapedSize==wanted&&shapedDpi==DeviceDpi)return;
            shapedSize=wanted;shapedDpi=DeviceDpi;
            if(wanted.IsEmpty){Region=null;return;}
            int d=Math.Min(Math.Min(Width,Height),Math.Max(12,20*DeviceDpi/96));
            if(d<2)return;
            using(var path=new GraphicsPath()){
                path.AddArc(0,0,d,d,180,90);
                path.AddArc(Width-d,0,d,d,270,90);
                path.AddArc(Width-d,Height-d,d,d,0,90);
                path.AddArc(0,Height-d,d,d,90,90);
                path.CloseFigure();
                Region=new Region(path);
            }
        }
        void Reflow(){
            if(stopping)return;
            if(!Min){
                WindowCorners();
                var r=ClientRectangle;r.Inflate(-Border,-Border);frame.Bounds=r;
                if(shell!=null&&lastShellBounds!=frame.ClientRectangle){
                    lastShellBounds=frame.ClientRectangle;
                    shell.Bounds=lastShellBounds;
                }
            }
            bool visible=!Min&&!full&&ready;
            if(shell!=null&&shellVisible!=visible){
                shell.IsVisible=visible;shellVisible=visible;
                if(visible)Post(new {type="presented"});
            }
            PositionSite();
            if(!Min&&shell!=null&&ready&&lastMaximized!=Max){
                lastMaximized=Max;
                Post(new {type="resize",max=Max});
            }
        }
        void PositionSite(){
            if(stopping)return;
            var p=Current;
            bool show=ready&&!intro&&!Min&&!modal&&p!=null&&p.View!=null&&!p.Invalid;
            if(!Min){
                var b=frame.Bounds;
                surface.Bounds=full?ClientRectangle:new Rectangle(b.Left+left,b.Top+top,Math.Max(1,b.Width-left-right),Math.Max(1,b.Height-top));
            }
            if(p?.View!=null){
                // The parent clips the page during a slide. Keep the renderer at
                // the wider endpoint, avoiding a full page reflow on every frame.
                var bounds=surface.ClientRectangle;
                if(slideWidth>0&&!full)
                    bounds.Width=Math.Max(bounds.Width,Math.Max(p.LastBounds.Width,Math.Min(frame.Width,slideWidth)));
                if(p.LastBounds!=bounds){
                    p.LastBounds=bounds;p.View.Bounds=bounds;
                }
                if(p.Shown!=show){p.View.IsVisible=show;p.Shown=show;}
            }
            ClipMenu();
            surface.Visible=show;
        }
        async void Initialize(object sender,EventArgs e){
            Reflow();
            try{
                var rules=Task.Run(()=>DomainTable.Read(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"Filters","HaGeZi-Light.txt")));
                var dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"BadgerBrowser","Profile");
                Directory.CreateDirectory(dir);
                var options=new CoreWebView2EnvironmentOptions { Language="ru-RU" };
                engine=await CoreWebView2Environment.CreateAsync(null,dir,options);
                if(stopping)return;
                var opts=engine.CreateCoreWebView2ControllerOptions();opts.ProfileName="BadgerShell";
                shell=await engine.CreateCoreWebView2ControllerAsync(frame.Handle,opts);
                if(stopping){shell.Close();return;}
                shell.IsVisible=false;
                shell.LostFocus+=(s,e)=>{if(!flyout.IsEmpty)Post(new {type="lostFocus"});};
                shell.DefaultBackgroundColor=dark;
                shell.AllowExternalDrop=false;
                shell.AcceleratorKeyPressed+=Accelerator;
                var ui=shell.CoreWebView2;
                var settings=ui.Settings;
                settings.IsWebMessageEnabled=true;
                settings.AreHostObjectsAllowed=false;
                settings.AreDevToolsEnabled=false;
                settings.AreDefaultContextMenusEnabled=false;
                settings.AreBrowserAcceleratorKeysEnabled=false;
                settings.IsZoomControlEnabled=false;
                settings.IsPinchZoomEnabled=false;
                settings.IsStatusBarEnabled=false;
                settings.IsPasswordAutosaveEnabled=false;
                settings.IsGeneralAutofillEnabled=false;
                ui.NavigationStarting+=(s,a)=>a.Cancel=a.Uri!=Entry||ready;
                ui.FrameNavigationStarting+=(s,a)=>a.Cancel=true;
                ui.NewWindowRequested+=(s,a)=>a.Handled=true;
                ui.LaunchingExternalUriScheme+=(s,a)=>a.Cancel=true;
                ui.PermissionRequested+=(s,a)=>a.State=CoreWebView2PermissionState.Deny;
                ui.DownloadStarting+=(s,a)=>a.Cancel=true;
                ui.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.Document);
                ui.WebResourceRequested+=Resource;
                ui.WebMessageReceived+=MessageFromShell;
                ui.ProcessFailed+=(s,a)=>{
                    if(a.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited||a.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited){
                        Later(()=>{MessageBox.Show("Сбой движка WebView2. Запустите BadgerBrowser снова.","BadgerBrowser");Close();});
                    }
                };
                shield.Extra=await rules;if(stopping)return;
                Reflow();ui.Navigate(Entry);
                await Task.Delay(15000);
                if(!stopping&&!ready){
                    MessageBox.Show(this,"Не удалось загрузить интерфейс. Проверьте, что установлен актуальный Microsoft Edge WebView2 Runtime, затем запустите программу снова.","BadgerBrowser");
                    Close();
                }
            }catch(WebView2RuntimeNotFoundException){
                if(stopping)return;
                if(MessageBox.Show(this,"Для запуска нужен Microsoft Edge WebView2 Runtime. Открыть страницу Microsoft? Выберите Evergreen Bootstrapper, установите компонент и снова запустите BadgerBrowser.","BadgerBrowser",MessageBoxButtons.YesNo,MessageBoxIcon.Information)==DialogResult.Yes)
                    Process.Start(new ProcessStartInfo(GetRuntime){UseShellExecute=true});
                Close();
            }catch(Exception ex){
                if(stopping)return;
                MessageBox.Show(this,"Запуск не удался. Проверьте распаковку архива и обновите Microsoft Edge WebView2 Runtime.\n\n"+ex.Message,"BadgerBrowser");
                Close();
            }
        }
        static readonly Dictionary<string,string> files=new Dictionary<string,string>{
            ["skin.js"]="text/javascript; charset=utf-8", ["skin.css"]="text/css; charset=utf-8",
            ["index.html"]="text/html; charset=utf-8", ["style.css"]="text/css; charset=utf-8",
            ["organize.js"]="text/javascript; charset=utf-8",["tools.js"]="text/javascript; charset=utf-8",
            ["deck.js"]="text/javascript; charset=utf-8",["ru.woff2"]="font/woff2",["en.woff2"]="font/woff2",
            ["icons.js"]="text/javascript; charset=utf-8",["browser.js"]="text/javascript; charset=utf-8",
            ["north.webp"]="image/webp",["kyoto.webp"]="image/webp",["badger.svg"]="image/svg+xml",["mark.png"]="image/png",
            ["400.ttf"]="font/ttf",["700.ttf"]="font/ttf",["orbit.woff2"]="font/woff2",
            ["ember.webp"]="image/webp",["glacier.webp"]="image/webp",["edenia.webp"]="image/webp",
            ["storm.webp"]="image/webp",["grove.webp"]="image/webp",["dunes.webp"]="image/webp",
            ["crimson.webp"]="image/webp",["tide.webp"]="image/webp",["gallery.webp"]="image/webp"
        };
        void Resource(object sender,CoreWebView2WebResourceRequestedEventArgs e){
            string url=e.Request.Uri;
            string name=url.StartsWith(Origin,StringComparison.Ordinal)?url.Substring(Origin.Length):"";
            if(e.Request.Method!="GET"||!files.TryGetValue(name,out var mime)){
                e.Response=engine.CreateWebResourceResponse(null,403,"Forbidden","Content-Type: text/plain");return;
            }
            var content=typeof(Browser).Assembly.GetManifestResourceStream("ui."+name);
            e.Response=engine.CreateWebResourceResponse(content,200,"OK",
              "Content-Type: "+mime+"\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n"+
              "Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
        }
        void Post(object message){
            if(stopping||shell==null)return;
            try{if(shell.CoreWebView2.Source==Entry)shell.CoreWebView2.PostWebMessageAsJson(json.Serialize(message));}
            catch(InvalidOperationException){} catch(COMException){}
        }
        void MessageFromShell(object sender,CoreWebView2WebMessageReceivedEventArgs e){
            if(stopping||e.Source!=Entry||shell.CoreWebView2.Source!=Entry)return;
            try{
                var m=json.Deserialize<Command>(e.WebMessageAsJson);
                if(m!=null)Later(()=>ProcessMessage(m));
            }catch(ArgumentException){}catch(InvalidOperationException){}
        }
        static bool Web(string raw){
            return raw!=null && raw.Length<=8192 && Uri.TryCreate(raw,UriKind.Absolute,out var uri) &&
                (uri.Scheme=="http"||uri.Scheme=="https") && !string.IsNullOrEmpty(uri.Host) &&
                uri.UserInfo.Length==0 && !uri.Host.TrimEnd('.').Equals("badger-ui.invalid",StringComparison.OrdinalIgnoreCase);
        }
        // Layer the in-shell menu over a child WebView2 HWND without hiding or resizing the site.
        void ClipMenu(){
            var bounds=surface.Bounds;
            if(flyout.IsEmpty||full){
                if(surface.Region!=null)surface.Region=null;
                clippedBounds=Rectangle.Empty;
                return;
            }
            if(clippedBounds==bounds)return;
            clippedBounds=bounds;
            var region=new Region(surface.ClientRectangle);
            var cut=flyout;
            cut.Offset(frame.Left-bounds.Left,frame.Top-bounds.Top);
            region.Exclude(cut);
            surface.Region=region;
        }
        async void ProcessMessage(Command m){
            if(stopping)return;
            var p=Current;
            try{
                switch(m.cmd){
                    case "ready":
                        ready=true;timer.Start();Reflow();bootMark?.Dispose();bootMark=null;
                        if(!Min&&!full)shell.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
                        break;
                    case "shield":UpdateShield(m);break;
                    case "trim":Trim(true);break;
                    case "memory":MemorySnapshot();break;
                    case "options":
                        cap=m.cap==4||m.cap==8||m.cap==12?m.cap:0;
                        minutes=Math.Max(0,Math.Min(120,m.minutes));
                        int newZoom=Math.Max(50,Math.Min(250,m.zoom));
                        if(newZoom!=zoom){
                            zoom=newZoom;
                            foreach(var t in pages.Values.Where(x=>x.View!=null)){
                                t.View.ZoomFactor=zoom/100.0;State(t);
                            }
                        }
                        if(minutes==0)foreach(var t in pages.Values.Where(x=>x.Sleep))Wake(t);
                        break;
                    case "intro":
                        intro=m.enabled;PositionSite();break;
                    case "layout":
                        slideWidth=m.enabled?Math.Max(1,m.job):0;
                        left=Math.Max(0,m.x);top=Math.Max(32,m.y);right=Math.Max(0,m.right);PositionSite();break;
                    case "navigate":
                        if(m.id<=0||!Web(m.url)||cleaning){
                            Post(new {type="fail",id=m.id});if(cleaning)ShowNotice("Дождитесь очистки профиля");return;
                        }
                        await Navigate(m.id,m.url,m.zoom);
                        break;
                    case "show":Switch(m.id);break;
                    case "close":
                        if(pages.TryGetValue(m.id,out var close))DisposePage(close);
                        break;
                    case "stop":p?.Core?.Stop();break;
                    case "reload":p?.Core?.Reload();break;
                    case "back":if(p?.Core?.CanGoBack==true)p.Core.GoBack();break;
                    case "forward":if(p?.Core?.CanGoForward==true)p.Core.GoForward();break;
                    case "mute":
                        if(pages.TryGetValue(m.id,out var sound)&&sound.View!=null){
                            sound.Core.IsMuted=!sound.Core.IsMuted;State(sound);
                        }
                        break;
                    case "zoom":
                        if(p?.View!=null){
                            p.View.ZoomFactor=Math.Max(0.3,Math.Min(3.0,m.zoom/100.0));
                            State(p);
                        }
                        break;
                    case "sleep":SuspendInactive(true);break;
                    case "awake":
                        if(pages.TryGetValue(m.id,out var keep)){
                            keep.Awake=m.enabled;
                            if(keep.Awake&&keep.View!=null)Wake(keep);
                            else keep.Inactive=DateTime.UtcNow;
                        }
                        break;
                    case "focus":shell.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);break;
                    case "modal":modal=m.enabled;PositionSite();break;
                    case "tabMenu":
                        flyout=m.enabled?new Rectangle(Math.Max(0,Math.Min(frame.Width,m.x)),Math.Max(0,Math.Min(frame.Height,m.y)),
                            Math.Max(0,Math.Min(frame.Width,m.width)),Math.Max(0,Math.Min(frame.Height,m.height))):Rectangle.Empty;
                        clippedBounds=Rectangle.Empty;
                        ClipMenu();
                        break;
                    case "copyUrl":
                        if(Web(m.url)){
                            try{Clipboard.SetText(m.url);ShowNotice("Адрес скопирован");}
                            catch(ExternalException){ShowNotice("Буфер обмена занят. Повторите попытку.");}
                        }
                        break;
                    case "notice":ShowNotice((m.text??"").Substring(0,Math.Min(260,m.text?.Length??0)));break;
                    case "drag":
                        if(full)break;
                        var pos=Cursor.Position;
                        if((DateTime.UtcNow-dragged).TotalMilliseconds<SystemInformation.DoubleClickTime&&Math.Abs(pos.X-dragpoint.X)<5&&Math.Abs(pos.Y-dragpoint.Y)<5){
                            dragged=DateTime.MinValue;ToggleMax();break;
                        }
                        dragged=DateTime.UtcNow;dragpoint=pos;
                        if(!Max&&(Control.MouseButtons&MouseButtons.Left)!=0){
                            ReleaseCapture();SendMessage(Handle,0xA1,(IntPtr)2,IntPtr.Zero);
                        }
                        break;
                    case "max":ToggleMax();break;
                    case "min":WindowState=FormWindowState.Minimized;break;
                    case "full":Fullscreen(!full);break;
                    case "quit":Close();break;
                    case "capture":await CaptureTile(p,m);break;
                    case "transfer":
                        if(transfers.TryGetValue(m.job,out var op)){
                            if(m.text=="pause"&&op.State==CoreWebView2DownloadState.InProgress)op.Pause();
                            else if(m.text=="resume"&&op.CanResume)op.Resume();
                            else if(m.text=="cancel"&&op.State==CoreWebView2DownloadState.InProgress)op.Cancel();
                        }
                        break;
                    case "folder":
                        var path=pages.Values.FirstOrDefault(x=>x.View!=null)?.Core.Profile.DefaultDownloadFolderPath;
                        if(path==null||!Directory.Exists(path))path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),"Downloads");
                        if(Directory.Exists(path))Process.Start(new ProcessStartInfo(path){UseShellExecute=true});
                        else ShowNotice("Папка загрузок не найдена");
                        break;
                    case "export":
                        if(m.text==null||!m.text.StartsWith("<!DOCTYPE NETSCAPE-Bookmark-file-1>",StringComparison.Ordinal))break;
                        using(var dlg=new SaveFileDialog {Filter="Закладки HTML|*.html",FileName="BadgerBookmarks.html",DefaultExt="html",AddExtension=true,OverwritePrompt=true}){
                            if(dlg.ShowDialog(this)==DialogResult.OK&&Path.GetExtension(dlg.FileName).Equals(".html",StringComparison.OrdinalIgnoreCase)){
                                File.WriteAllText(dlg.FileName,m.text,new UTF8Encoding(false));
                                ShowNotice("Закладки сохранены");
                            }
                        }
                        break;
                    case "clear":if(!cleaning)await ClearSites();break;
                }
            }catch(Exception ex){
                if(!stopping)ShowNotice("Не удалось выполнить действие. "+ex.Message);
            }
        }
        void Switch(int id){
            var old=Current;
            if(id!=active){
                if(full)Fullscreen(false);
                if(old!=null){
                    old.Inactive=DateTime.UtcNow;
                    if(old.View!=null&&old.Shown){old.View.IsVisible=false;old.Shown=false;}
                }
                active=id;
            }
            var p=Current;
            if(p?.View!=null)Wake(p);
            PositionSite();
            if(!ready)return;
            if(p?.View!=null&&!modal&&!intro&&!Min){
                p.View.NotifyParentWindowPositionChanged();
                p.View.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
            }else if(!Min)shell.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
        }
        async Task<CoreWebView2Controller> MakeView(){
            var opts=engine.CreateCoreWebView2ControllerOptions();opts.ProfileName="BadgerWeb";
            var view=await engine.CreateCoreWebView2ControllerAsync(surface.Handle,opts);
            view.IsVisible=false;
            return view;
        }
        async Task Navigate(int id,string url,int pageZoom){
            if(pages.TryGetValue(id,out var exists)){
                exists.Initial=url;
                if(exists.View!=null){Wake(exists);exists.Core.Navigate(url);}
                return;
            }
            var p=new Page {Id=id,Dest=url,Initial=url,Busy=true};
            pages.Add(id,p);
            try{
                var view=await MakeView();
                if(!Live(p)){view.Close();return;}
                p.View=view;
                view.DefaultBackgroundColor=dark;
                view.AllowExternalDrop=false;
                p.LastBounds=surface.ClientRectangle;view.Bounds=p.LastBounds;
                view.ZoomFactor=Math.Max(0.3,Math.Min(3.0,pageZoom/100.0));
                view.AcceleratorKeyPressed+=Accelerator;
                view.ZoomFactorChanged+=(s,e)=>State(p);
                var core=p.Core;
                // Third-party pages never receive a host bridge or read UI storage.
                core.Settings.IsWebMessageEnabled=false;
                core.Settings.AreHostObjectsAllowed=false;
                core.Settings.IsPasswordAutosaveEnabled=false;
                core.Settings.IsGeneralAutofillEnabled=false;
                core.Settings.IsBuiltInErrorPageEnabled=true;
                core.Settings.IsStatusBarEnabled=true;
                core.LaunchingExternalUriScheme+=(s,e)=>e.Cancel=true;
                core.WebResourceRequested+=(sender,args)=>CheckRequest(p,args);
                Listen(p);WorkerListener();
                core.DOMContentLoaded+=(s,e)=>{if(Live(p)&&p.Navigation==e.NavigationId)StylePage(p);};
                core.NavigationStarting+=(s,e)=>{
                    if(!Live(p)||!Web(e.Uri)){
                        e.Cancel=true;
                        if(Live(p)&&active==id)Later(()=>ShowNotice("Разрешены только адреса HTTP и HTTPS"));
                        return;
                    }
                    if(p.Navigation!=0&&p.Navigation!=e.NavigationId)p.FirstOnly=false;
                    p.Main=e.Uri;p.Site=Shield.Site(e.Uri);p.Styled=false;p.Blocked=0;p.Stable=false;
                    p.Navigation=e.NavigationId;p.Busy=true;
                    Status(p);
                    State(p);
                };
                core.SourceChanged+=(s,e)=>{
                    if(!Live(p))return;
                    string location=core.Source;
                    if(Web(location))p.Dest=location;
                    Publish(p,false);
                };
                core.HistoryChanged+=(s,e)=>State(p);
                core.DocumentTitleChanged+=(s,e)=>State(p);
                core.NavigationCompleted+=(s,e)=>{
                    if(!Live(p)||e.NavigationId!=p.Navigation)return;
                    p.Busy=false;
                    string location=core.Source;
                    bool valid=Web(location);
                    if(valid)p.Dest=location;
                    p.Stable=e.IsSuccess&&valid;
                    p.Main=p.Dest;p.Site=Shield.Site(p.Dest);
                    Publish(p,p.Stable);
                };
                core.FaviconChanged+=(s,e)=>Favicon(p);
                core.IsDocumentPlayingAudioChanged+=(s,e)=>State(p);
                core.IsMutedChanged+=(s,e)=>State(p);
                core.WindowCloseRequested+=(s,e)=>{
                    if(Live(p))Post(new {type="close",id});
                };
                core.NewWindowRequested+=(s,e)=>{
                    e.Handled=true;
                    if(!Live(p))return;
                    if(e.IsUserInitiated&&Web(e.Uri))Post(new {type="popup",url=e.Uri});
                    else if(active==p.Id)Later(()=>ShowNotice("Всплывающее окно заблокировано"));
                };
                core.PermissionRequested+=(s,e)=>{
                    if(!Live(p)||id!=active||!Web(e.Uri)){
                        e.SavesInProfile=false;e.State=CoreWebView2PermissionState.Deny;return;
                    }
                    if(e.PermissionKind==CoreWebView2PermissionKind.Camera||e.PermissionKind==CoreWebView2PermissionKind.Microphone){
                        p.Media=true;e.SavesInProfile=false;
                    }
                    if(e.PermissionKind==CoreWebView2PermissionKind.Notifications||e.PermissionKind==CoreWebView2PermissionKind.MultipleAutomaticDownloads)
                        e.State=CoreWebView2PermissionState.Deny;
                };
                core.ScreenCaptureStarting+=(s,e)=>{if(!Live(p)||id!=active)e.Cancel=true;else p.Media=true;};
                core.ContainsFullScreenElementChanged+=(s,e)=>{
                    if(!Live(p))return;
                    bool requested=p.Video=core.ContainsFullScreenElement;
                    if(id!=active)return;
                    Later(()=>{if(Live(p)&&id==active)Fullscreen(requested);});
                };
                core.DownloadStarting+=(s,e)=>{
                    if(!Live(p)||id!=active){e.Cancel=true;return;}
                    Track(p,e.DownloadOperation);
                };
                core.ProcessFailed+=(s,e)=>{
                    if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited)Later(()=>Fail(p));
                };
                if(id==active)Switch(id);
                core.Navigate(p.Initial);
            }catch(Exception){Fail(p);}
        }
        // Collapse property changes into a single snapshot per UI turn.
        // URL commits and successful visits bypass the queue.
        void State(Page p){
            if(!Live(p)||p.View==null||p.Queued)return;
            p.Queued=true;
            Later(()=>{if(p.Queued)Publish(p,false);});
        }
        void Publish(Page p,bool visited){
            p.Queued=false;
            if(!Live(p)||p.View==null)return;
            try{
                var c=p.Core;
                string title=c.DocumentTitle??"";
                if(title.Length>220)title=title.Substring(0,220);
                var payload=json.Serialize(new {type="state",id=p.Id,url=p.Dest,title,back=c.CanGoBack,forward=c.CanGoForward,
                    audio=c.IsDocumentPlayingAudio,mute=c.IsMuted,zoom=(int)Math.Round(p.View.ZoomFactor*100),
                    sleep=p.Sleep,busy=p.Busy,visited});
                if(!visited&&p.LastState==payload)return;
                if(shell!=null&&shell.CoreWebView2.Source==Entry){
                    shell.CoreWebView2.PostWebMessageAsJson(payload);
                    p.LastState=payload;
                }
            }catch(InvalidOperationException){} catch(COMException){}
        }
        async void Favicon(Page p){
            if(!Live(p))return;
            if(p.LoadingIcon){p.IconDirty=true;return;}
            p.LoadingIcon=true;
            var nav=p.Navigation;
            try{
                using(var data=await p.Core.GetFaviconAsync(CoreWebView2FaviconImageFormat.Png))
                using(var stream=new MemoryStream()){
                    if(data==null)return;
                    byte[] buf=new byte[4096];int n;
                    while((n=await data.ReadAsync(buf,0,buf.Length))>0){
                        if(stream.Length+n>65536)return;
                        stream.Write(buf,0,n);
                    }
                    if(Live(p)&&nav==p.Navigation&&stream.Length>0)Post(new {type="favicon",id=p.Id,icon="data:image/png;base64,"+Convert.ToBase64String(stream.ToArray())});
                }
            }catch(Exception){ /* A missing icon never blocks navigation. */ }
            finally{
                p.LoadingIcon=false;
                if(p.IconDirty&&Live(p)){p.IconDirty=false;Later(()=>Favicon(p));}
            }
        }
        // Only the explicit capture button in the trusted shell sends this command.
        // Neither arbitrary URLs nor hidden tabs can be captured.
        async Task CaptureTile(Page p,Command m){
            string image=null;
            try{
                if(p!=null&&p.Id==m.id&&p.Shown&&!modal&&!Min&&!full&&Live(p)&&!p.Busy&&
                  Web(m.url)&&m.url==p.Dest&&m.url==p.Core.Source){
                    var nav=p.Navigation;
                    using(var ms=new MemoryStream()){
                        await p.Core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg,ms);
                        if(ms.Length>0&&ms.Length<=24*1024*1024){
                            string preview=await Task.Run(()=>{
                                ms.Position=0;
                                using(var src=Image.FromStream(ms))
                                using(var dest=new Bitmap(720,480,PixelFormat.Format24bppRgb))
                                using(var g=Graphics.FromImage(dest))
                                using(var output=new MemoryStream()){
                                    g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                                    double scale=Math.Max(720.0/src.Width,480.0/src.Height);
                                    int w=(int)Math.Ceiling(src.Width*scale),h=(int)Math.Ceiling(src.Height*scale);
                                    g.DrawImage(src,new Rectangle((720-w)/2,0,w,h));
                                    dest.Save(output,ImageFormat.Jpeg);
                                    return "data:image/jpeg;base64,"+Convert.ToBase64String(output.ToArray());
                                }
                            });
                            if(Live(p)&&Current==p&&p.Shown&&nav==p.Navigation&&m.url==p.Dest&&!p.Busy)image=preview;
                        }
                    }
                }
            }catch(Exception){ /* View closed, resized or no longer displaying the requested page. */ }
            Post(new {type="snapshot",id=m.id,job=m.job,url=m.url,image});
        }
        void Track(Page p,CoreWebView2DownloadOperation op){
            int number=++job;
            bool counted=true;
            long posted=0;
            p.Jobs++;transfers[number]=op;
            void Update(bool force){
                if(stopping||!transfers.ContainsKey(number))return;
                var now=Stopwatch.GetTimestamp();
                if(!force&&now-posted<Stopwatch.Frequency/4)return;
                posted=now;
                try{
                    var state=op.State;
                    bool running=state==CoreWebView2DownloadState.InProgress;
                    bool resume=state==CoreWebView2DownloadState.Interrupted&&op.CanResume;
                    string name;
                    try{name=Path.GetFileName(op.ResultFilePath);}catch{name="Файл";}
                    string reason=state==CoreWebView2DownloadState.Interrupted?op.InterruptReason.ToString():"";
                    Post(new {type="download",job=number,title=name,state=state.ToString(),
                        bytes=op.BytesReceived,total=op.TotalBytesToReceive,resume,reason});
                    bool open=running||resume;
                    if(open!=counted){p.Jobs=Math.Max(0,p.Jobs+(open?1:-1));counted=open;}
                    if(!open)transfers.Remove(number);
                }catch(Exception){
                    transfers.Remove(number);
                    if(counted)p.Jobs=Math.Max(0,p.Jobs-1);
                    Post(new {type="download",job=number,title="Файл",state="Interrupted"});
                }
            }
            op.BytesReceivedChanged+=(s,e)=>Update(false);
            op.StateChanged+=(s,e)=>Update(true);
            Update(true);
        }
        void DisposePage(Page p){
            if(p.Invalid)return;
            p.Invalid=true;changedShield.Remove(p);pages.Remove(p.Id);
            if(active==p.Id){active=0;surface.Visible=false;if(full)Fullscreen(false);}
            try{p.View?.Close();}catch(COMException){}catch(InvalidOperationException){}
            p.View=null;
            if(p==workerOwner){workerOwner=null;WorkerListener();}
        }
        void Fail(Page p){
            if(!Live(p))return;
            DisposePage(p);
            Post(new {type="fail",id=p.Id});
        }
        async Task ClearSites(){
            cleaning=true;transfers.Clear();
            foreach(var p in pages.Values.ToArray())DisposePage(p);
            CoreWebView2Controller clean=null;
            try{
                clean=await MakeView();
                await clean.CoreWebView2.Profile.ClearBrowsingDataAsync();
                if(!stopping)ShowNotice("Данные сайтов очищены");
            }finally{clean?.Close();cleaning=false;}
        }
        void Wake(Page p){
            if(p.View==null||!Live(p))return;
            if(p.Sleep||p.PendingSleep){
                p.Core.Resume();p.Sleep=false;State(p);StylePage(p);
            }
        }
        void SuspendInactive(bool force){
            if(stopping||(!force&&minutes==0))return;
            int waiting=0;
            foreach(var p in pages.Values){
                if(!force&&(DateTime.UtcNow-p.Inactive).TotalMinutes<minutes)continue;
                SuspendOne(p,force);
                if(!force&&p.PendingSleep&&++waiting>=4)break;
            }
        }
        void Accelerator(object sender,CoreWebView2AcceleratorKeyPressedEventArgs e){
            var kind=e.KeyEventKind;
            if(kind!=CoreWebView2KeyEventKind.KeyDown&&kind!=CoreWebView2KeyEventKind.SystemKeyDown)return;
            var key=(Keys)e.VirtualKey;
            bool ctrl=GetKeyState(17)<0,shift=GetKeyState(16)<0,alt=GetKeyState(18)<0;
            string command=null;
            if(ctrl&&!alt){
                if(shift){
                    if(key==Keys.T)command="undo";
                    else if(key==Keys.B)command="bookmarks";
                    else if(key==Keys.Tab)command="prev";
                }else{
                    switch(key){
                        case Keys.Tab:command="next";break;
                        case Keys.L:case Keys.K:command="address";break;
                        case Keys.T:command="new";break;
                        case Keys.W:command="close";break;
                        case Keys.D:command="save";break;
                        case Keys.H:command="history";break;
                        case Keys.J:command="downloads";break;
                        case Keys.R:command="refresh";break;
                        case Keys.Add:case Keys.Oemplus:command="in";break;
                        case Keys.Subtract:case Keys.OemMinus:command="out";break;
                        case Keys.D0:case Keys.NumPad0:command="zoomReset";break;
                    }
                    if(key>=Keys.D1&&key<=Keys.D9)command=((int)key-(int)Keys.D0).ToString(CultureInfo.InvariantCulture);
                }
            }else if(alt&&!ctrl){
                if(key==Keys.Left)command="back";
                if(key==Keys.Right)command="forward";
                if(key==Keys.Home)command="home";
                if(key==Keys.D)command="address";
            }else if(!alt&&!ctrl){
                if(key==Keys.F11)command="full";
                if(key==Keys.F5)command="refresh";
                if(key==Keys.F6)command="address";
                if(key==Keys.Escape&&full&&Current?.Video!=true)command="full";
            }
            if(command==null)return;
            e.Handled=true;
            if(e.PhysicalKeyStatus.WasKeyDown!=0&&command!="in"&&command!="out")return;
            Later(()=>{
                if(command=="full"){Fullscreen(!full);return;}
                if(full)Fullscreen(false);
                if(command=="address"||command=="new"||command=="history"||command=="downloads"||command=="bookmarks")
                    shell.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
                Post(new {type="key",key=command});
            });
        }
    }
}
