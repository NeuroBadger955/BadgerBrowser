package ru.badgerbrowser.mobile;

import android.app.*;
import android.content.*;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.net.http.SslError;
import android.os.*;
import android.view.*;
import android.widget.*;
import android.webkit.*;
import java.util.*;
import java.io.*;
import java.net.URI;
import org.json.*;

/**
 * Only the bundled, network-isolated UI receives a message port.
 * Internet documents use different WebViews without app interfaces.
 */
public final class MainActivity extends Activity {
    private static final String ORIGIN="https://badger.invalid";
    private static final String ROOT=ORIGIN+"/index.html";
    private static final int PICK=820;
    private static final int INK=0xff100f14;
    private FrameLayout root,pane;
    private WebView ui;
    private ImageView launchMark;
    private AlertDialog startError;
    private WebMessagePort port;
    private boolean ready,paused,destroying;
    private String pending="";
    private final Map<Integer,Page> pages=new LinkedHashMap<>(4,0.75f,true);
    private int shown=0,limit=2;
    private volatile DomainFilter domains;
    private volatile boolean block=true;
    private volatile Set<String> except=Collections.emptySet();
    private ValueCallback<Uri[]> chooser;
    private View video;
    private WebChromeClient.CustomViewCallback customDone;
    private static final Map<String,String> types=new HashMap<>();
    static {
        types.put("html","text/html");types.put("css","text/css");types.put("js","text/javascript");
        types.put("woff2","font/woff2");types.put("webp","image/webp");types.put("png","image/png");
    }
    private int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}
    private static String safe(String str,int len) {
        return str==null?"":str.substring(0,Math.min(str.length(),len));
    }
    static boolean web(String raw){
        if(raw==null||raw.length()>16384||raw.indexOf('\\')>=0)return false;
        try{
            URI u=new URI(raw);
            String h=DomainFilter.canonical(u.getHost());
            return ("https".equalsIgnoreCase(u.getScheme())||"http".equalsIgnoreCase(u.getScheme()))
              && !h.isEmpty()&&!h.equals("badger.invalid")&&u.getRawUserInfo()==null&&u.getPort()<=65535;
        }catch(Exception e){return false;}
    }
    private static String host(String url){
        return url==null?"":DomainFilter.canonical(Uri.parse(url).getHost());
    }
    private String incoming(Intent intent){
        if(intent!=null&&Intent.ACTION_VIEW.equals(intent.getAction())){
            String url=intent.getDataString();if(web(url))return url;
        }
        return "";
    }
    @Override protected void onCreate(Bundle state){
        super.onCreate(state);
        pending=state==null?incoming(getIntent()):"";
        root=new FrameLayout(this);
        root.setBackgroundColor(INK);
        setContentView(root);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((view,insets)->{
                Insets a=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                view.setPadding(a.left,a.top,a.right,a.bottom);return WindowInsets.CONSUMED;
            });
            root.requestApplyInsets();
        }
        pane=new FrameLayout(this);pane.setBackgroundColor(INK);pane.setVisibility(View.GONE);
        FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(-1,-1);lp.bottomMargin=dp(106);
        root.addView(pane,lp);
        Thread loader=new Thread(()->{
            android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND);
            try(InputStream f=getAssets().open("Filters/HaGeZi-Light.txt")){
                DomainFilter loaded=DomainFilter.read(f);
                domains=loaded;
                runOnUiThread(()->event("rules","count",loaded.count));
            }catch(IOException ignored){}
        },"domain-index");
        loader.start();
        launchMark=new ImageView(this);
        launchMark.setImageResource(ru.badgerbrowser.mobile.R.drawable.badger);
        launchMark.setPadding(0,0,0,0);
        launchMark.setScaleType(ImageView.ScaleType.FIT_CENTER);
        root.addView(launchMark,new FrameLayout.LayoutParams(dp(82),dp(82),Gravity.CENTER));
        try{createUI();}catch(RuntimeException e){unavailable();}
    }
    private void unavailable(){
        if(destroying||isFinishing()||(startError!=null&&startError.isShowing()))return;
        startError=new AlertDialog.Builder(this).setTitle("BadgerBrowser")
          .setMessage("Не удалось запустить интерфейс. Проверьте обновления Android System WebView или Chrome и откройте приложение снова.")
          .setNegativeButton("Закрыть",(d,w)->finish())
          .setPositiveButton("Повторить",(d,w)->recreate()).setOnCancelListener(d->finish()).show();
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);setIntent(intent);String url=incoming(intent);
        if(!url.isEmpty()){if(ready)event("external","url",url);else pending=url;}
    }
    private void event(String type,Object... values){
        if(!ready||destroying||port==null)return;
        try{
            JSONObject o=new JSONObject().put("type",type);
            for(int i=0;i<values.length;i+=2)o.put((String)values[i],values[i+1]);
            port.postMessage(new WebMessage(o.toString()));
        }catch(JSONException|IllegalStateException ignored){}
    }
    private static WebResourceResponse empty(){
        return new WebResourceResponse("text/plain","utf-8",403,"Blocked",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(new byte[0]));
    }
    private WebResourceResponse local(WebResourceRequest request){
        Uri uri=request.getUrl();
        if(!"GET".equals(request.getMethod())||!"https".equals(uri.getScheme())||!"badger.invalid".equals(uri.getAuthority()))return empty();
        String path=uri.getPath();
        if(path==null||!path.matches("/[a-z0-9_-]+[.][a-z0-9]+"))return empty();
        String mime=types.get(path.substring(path.lastIndexOf('.')+1));if(mime==null)return empty();
        try{
            Map<String,String> headers=new HashMap<>();
            headers.put("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; base-uri 'none'; frame-src 'none'; form-action 'none'; object-src 'none'; connect-src 'none'");
            headers.put("X-Content-Type-Options","nosniff");
            headers.put("Cache-Control","no-store");
            return new WebResourceResponse(mime,mime.startsWith("text/")?"utf-8":null,200,"OK",headers,getAssets().open("ui"+path));
        }catch(IOException error){return empty();}
    }
    @SuppressWarnings("deprecation") private void settings(WebView v,boolean shell){
        WebSettings s=v.getSettings();
        v.setBackgroundColor(shell?INK:Color.WHITE);
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowContentAccess(false);s.setAllowFileAccess(false);
        s.setAllowFileAccessFromFileURLs(false);s.setAllowUniversalAccessFromFileURLs(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSafeBrowsingEnabled(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setGeolocationEnabled(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setSupportZoom(!shell);
        s.setBuiltInZoomControls(!shell);s.setDisplayZoomControls(false);
        s.setLoadWithOverviewMode(!shell);s.setUseWideViewPort(!shell);
        s.setSupportMultipleWindows(false);
        CookieManager.getInstance().setAcceptThirdPartyCookies(v,false);
        if(shell){s.setTextZoom(100);s.setCacheMode(WebSettings.LOAD_NO_CACHE);}
        v.setOverScrollMode(shell?View.OVER_SCROLL_NEVER:View.OVER_SCROLL_IF_CONTENT_SCROLLS);
        v.setSaveEnabled(false);
    }
    private void createUI(){
        ready=false;
        final WebView localUI=new WebView(this);
        ui=localUI;settings(ui,true);
        ui.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return local(r);}
            @Override public void onPageFinished(WebView v,String url){
                if(!ROOT.equals(url)||v!=ui||port!=null)return;
                android.util.Log.i("BadgerUI","Local page loaded");
                WebMessagePort[] pair=v.createWebMessageChannel();port=pair[0];
                port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                    @Override public void onMessage(WebMessagePort channel,WebMessage msg){
                        if(channel!=port||destroying||v!=ui||!ROOT.equals(v.getUrl()))return;
                        try{command(new JSONObject(msg.getData()));}
                        catch(JSONException|IllegalArgumentException ex){notice("Не удалось выполнить команду");}
                    }
                });
                v.postWebMessage(new WebMessage("badger-mobile",new WebMessagePort[]{pair[1]}),Uri.parse(ORIGIN));
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(v==ui&&r.isForMainFrame()&&!ready)unavailable();
            }
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
                if(view==ui){ready=false;root.removeView(view);ui=null;view.destroy();closePort();unavailable();}
                return true;
            }
        });
        ui.setWebChromeClient(new Chrome(null));
        root.addView(ui,0,new FrameLayout.LayoutParams(-1,-1));
        ui.loadUrl(ROOT);
        // A slow WebView startup is not a failed load. Keep the mark until the local UI responds.
    }
    private void notice(String text){Toast.makeText(this,text,Toast.LENGTH_SHORT).show();}
    private void closePort(){
        if(port!=null){try{port.close();}catch(IllegalStateException ignored){}port=null;}
    }
    private void command(JSONObject o) throws JSONException{
        int id=o.optInt("id",0);String url=o.optString("url","");
        String op=o.optString("cmd","");
        if("ready".equals(op)){
            ready=true;
            if(launchMark!=null){root.removeView(launchMark);launchMark=null;}
            if(startError!=null){startError.dismiss();startError=null;}
            android.util.Log.i("BadgerUI","Local channel ready");
            event("init","url",pending,"count",domains==null?0:domains.count);pending="";return;
        }
        if(!ready)return;
        Page page=pages.get(id);
        switch(op){
            case "config":
                block=o.optBoolean("block",true);limit=Math.max(1,Math.min(3,o.optInt("limit",2)));
                HashSet<String> hosts=new HashSet<>();
                JSONArray arr=o.optJSONArray("except");
                if(arr!=null)for(int i=0;i<arr.length()&&i<300;i++)hosts.add(DomainFilter.canonical(arr.optString(i)));
                except=hosts;trim(limit);break;
            case "show":
                if(id<=0||!web(url)){event("fail","id",id,"url",url,"reason","Некорректный адрес");return;}
                boolean make=page==null;
                if(make){page=new Page(id);pages.put(id,page);}
                present(page);
                boolean desktop=o.optBoolean("desktop");
                if(page.desktop!=desktop)page.setDesktop(desktop);
                if(make||o.optBoolean("load"))page.load(url);
                else page.report(false);
                trim(limit);break;
            case "hide":hideSite();break;
            case "drop":drop(id,false);break;
            case "stop":if(page!=null){page.view.stopLoading();page.loading=false;page.report(false);}break;
            case "reload":if(page!=null){page.failed=false;page.view.reload();}break;
            case "back":if(page!=null&&page.view.canGoBack())page.view.goBack();else event("home");break;
            case "forward":if(page!=null&&page.view.canGoForward())page.view.goForward();break;
            case "share":if(web(url))startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,url),"Поделиться ссылкой"));break;
            case "copy":if(web(url)){getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Адрес",url));if(Build.VERSION.SDK_INT<33)notice("Адрес скопирован");}break;
            case "downloads":
                try{startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS));}
                catch(ActivityNotFoundException e){notice("Откройте «Загрузки» в приложении «Файлы»");}break;
            case "find":if(page!=null){String query=safe(o.optString("text",""),512);if(query.isEmpty())page.view.clearMatches();else page.view.findAllAsync(query);}break;
            case "next":if(page!=null)page.view.findNext(o.optBoolean("forward",true));break;
            case "clear":
                for(int key:new ArrayList<>(pages.keySet()))drop(key,true);
                ui.clearCache(true);
                CookieManager.getInstance().removeAllCookies(done->{CookieManager.getInstance().flush();notice("Файлы cookie и кэш очищены");});
                break;
            case "exit":moveTaskToBack(true);break;
        }
    }

    private void present(Page p){
        if(shown!=p.id){hideSite();shown=p.id;pane.addView(p.view,new FrameLayout.LayoutParams(-1,-1));}
        pane.setVisibility(View.VISIBLE);if(!paused)p.view.onResume();
    }
    private void hideSite(){
        if(video!=null)endVideo();
        if(shown==0)return;
        Page old=pages.get(shown);if(old!=null)old.view.onPause();
        pane.setVisibility(View.GONE);pane.removeAllViews();shown=0;if(ui!=null&&!destroying)ui.requestFocus();
    }
    private void drop(int id,boolean expired){
        if(shown==id)hideSite();
        Page p=pages.remove(id);if(p==null)return;
        p.closed=true;p.view.destroy();
        if(expired)event("released","id",id);
    }
    private void trim(int cap){
        for(int key:new ArrayList<>(pages.keySet())){
            if(pages.size()<=cap)break;
            if(key!=shown)drop(key,true);
        }
    }
    @Override public void onTrimMemory(int level){
        super.onTrimMemory(level);
        if(level>=TRIM_MEMORY_RUNNING_LOW)trim(1);
    }
    private final class Page extends WebViewClient {
        final WebView view;
        final int id;
        final String mobileUA;
        volatile String main="";
        volatile boolean closed;
        String address="",title="";
        boolean loading,desktop,failed;
        int progress;
        final java.util.concurrent.atomic.AtomicInteger hits=new java.util.concurrent.atomic.AtomicInteger();
        Page(int key){
            id=key;
            view=new WebView(MainActivity.this);settings(view,false);
            mobileUA=view.getSettings().getUserAgentString();
            view.setWebViewClient(this);
            view.setWebChromeClient(new Chrome(this));
            view.setDownloadListener((url,ua,disposition,mime,length)->{
                if(shown==id&&!closed)download(url,ua,disposition,mime,length);
            });
            view.setFindListener((ordinal,count,done)->{
                if(done&&!closed&&shown==id)event("found","id",id,"index",count==0?0:ordinal+1,"total",count);
            });
            view.setOnLongClickListener(v->{
                WebView.HitTestResult h=view.getHitTestResult();
                if(h==null||closed||shown!=id)return false;
                String link=h.getExtra();
                if(web(link)&&(h.getType()==WebView.HitTestResult.SRC_ANCHOR_TYPE||h.getType()==WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE)){
                    event("link","url",link);return true;
                }
                return false;
            });
        }
        void setDesktop(boolean value){
            desktop=value;
            String ua=mobileUA.replaceFirst("\\(Linux[^)]*\\)","(X11; Linux x86_64)").replace(" Mobile "," ").replace("Version/4.0 ","");
            view.getSettings().setUserAgentString(value?ua:mobileUA);
            view.getSettings().setUseWideViewPort(true);
        }
        void load(String url){
            failed=false;title="";address=url;main=host(url);loading=true;progress=0;hits.set(0);
            view.loadUrl(url);report(false);
        }
        void report(boolean visit){
            if(closed||failed||!web(address))return;
            event("state","id",id,"url",address,"title",safe(title,180),"loading",loading,
                "back",view.canGoBack(),"forward",view.canGoForward(),"blocked",hits.get(),
                "progress",progress,"visit",visit);
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
            if(!r.isForMainFrame())return false;
            if(web(r.getUrl().toString()))return false;
            if(r.hasGesture()&&shown==id)notice("Поддерживаются ссылки HTTP и HTTPS");
            return true;
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
            String h=DomainFilter.canonical(r.getUrl().getHost());
            if("badger.invalid".equals(h))return empty();
            if(!block||r.isForMainFrame()||h.isEmpty()||closed||h.equals(main)||except.contains(main))return null;
            DomainFilter index=domains;
            if(DomainFilter.builtIn(h)||(index!=null&&index.matches(h))){
                int count=hits.incrementAndGet();
                if(count==1||count%10==0)runOnUiThread(()->{if(!closed)event("count","id",id,"blocked",hits.get());});
                return new WebResourceResponse("text/plain","utf-8",204,"No Content",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
            return null;
        }
        @Override public void onPageStarted(WebView v,String url,Bitmap icon){
            if(closed||!web(url))return;
            if(!url.equals(address))title="";
            failed=false;address=url;main=host(url);loading=true;hits.set(0);progress=5;report(false);
        }
        @Override public void doUpdateVisitedHistory(WebView v,String url,boolean reload){
            if(!closed&&web(url)){address=url;main=host(url);report(false);}
        }
        @Override public void onPageFinished(WebView v,String url){
            if(closed||failed||!web(url)||!url.equals(v.getUrl()))return;
            address=url;main=host(url);loading=false;title=safe(v.getTitle(),180);progress=100;report(true);
        }
        void error(String url,String why){
            if(closed)return;
            failed=true;loading=false;
            if(shown==id)hideSite();
            event("fail","id",id,"url",web(url)?url:address,"reason",why);
        }
        @Override public void onReceivedError(WebView v,WebResourceRequest request,WebResourceError e){
            if(request.isForMainFrame()&&!failed)error(request.getUrl().toString(),
                    e.getErrorCode()==ERROR_HOST_LOOKUP?"Сайт не найден. Проверьте адрес и интернет.":"Не удалось загрузить страницу. Проверьте соединение.");
        }
        @Override public void onReceivedSslError(WebView v,SslErrorHandler h,SslError error){
            h.cancel();
            if(Objects.equals(address,error.getUrl()))error(address,"Браузер не смог проверить сертификат сайта. Подключение прервано.");
        }
        @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail detail){
            if(!closed){if(shown==id)error(address,"Система остановила страницу. Попробуйте открыть её снова.");drop(id,true);}
            return true;
        }
    }
    private final class Chrome extends WebChromeClient {
        private final Page page;
        Chrome(Page p){page=p;}
        @Override public boolean onConsoleMessage(ConsoleMessage msg){
            if(page!=null||ready)return true;
            if(msg.messageLevel()==ConsoleMessage.MessageLevel.ERROR){
                String file=msg.sourceId()==null?"":msg.sourceId().replace(ORIGIN+"/","");
                if(!file.matches("[a-z0-9_-]+[.](js|html)"))file="local";
                android.util.Log.e("BadgerUI","Failed to start UI at "+file+" line "+msg.lineNumber());
                if(msg.message().contains("Uncaught"))unavailable();
            }
            return true;
        }
        @Override public void onProgressChanged(WebView v,int progress){
            if(page!=null&&!page.closed&&page.loading&&(progress==100||progress-page.progress>=12)){
                page.progress=progress;if(shown==page.id)event("progress","id",page.id,"value",progress);
            }
        }
        @Override public void onReceivedTitle(WebView v,String title){
            if(page!=null&&!page.closed&&Objects.equals(v.getUrl(),page.address)){
                page.title=safe(title,180);page.report(false);
            }
        }
        @Override public void onPermissionRequest(PermissionRequest r){r.deny();}
        @Override public void onShowCustomView(View content,CustomViewCallback cb){
            if(video!=null||page==null||shown!=page.id){cb.onCustomViewHidden();return;}
            video=content;customDone=cb;
            root.addView(content,new FrameLayout.LayoutParams(-1,-1));content.setBackgroundColor(Color.BLACK);
        }
        @Override public void onHideCustomView(){endVideo();}
        @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
            if(chooser!=null||(page!=null&&shown!=page.id))return false;
            chooser=cb;
            Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
            i.setType(page==null?"image/*":"*/*");
            if(page!=null&&params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE)i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
            try{startActivityForResult(i,PICK);}catch(ActivityNotFoundException e){chooser=null;cb.onReceiveValue(null);}
            return true;
        }
    }
    private void endVideo(){
        if(video==null)return;
        root.removeView(video);video=null;
        WebChromeClient.CustomViewCallback cb=customDone;customDone=null;if(cb!=null)cb.onCustomViewHidden();
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode!=PICK||chooser==null)return;
        ValueCallback<Uri[]> callback=chooser;chooser=null;
        List<Uri> uris=new ArrayList<>();
        if(resultCode==RESULT_OK&&data!=null){
            ClipData items=data.getClipData();
            int len=items==null?1:Math.min(items.getItemCount(),20);
            for(int i=0;i<len;i++){
                Uri u=items==null?data.getData():items.getItemAt(i).getUri();
                if(u!=null&&"content".equals(u.getScheme())&&u.getAuthority()!=null&&
                    !u.getAuthority().startsWith(getPackageName()))uris.add(u);
            }
        }
        callback.onReceiveValue(uris.isEmpty()?null:uris.toArray(new Uri[0]));
    }
    private void download(String url,String ua,String content,String mime,long size){
        if(!web(url)){notice("Для загрузки нужна прямая ссылка HTTP или HTTPS");return;}
        String file=URLUtil.guessFileName(url,content,mime).replaceAll("[^\\p{L}\\p{N}_. -]","_").replaceFirst("^\\.+","");
        final String name=file.isEmpty()?"BadgerDownload":safe(file,120);
        new AlertDialog.Builder(this).setTitle("Скачать файл?")
          .setMessage(name+"\n"+host(url)+(size>0?"\n"+android.text.format.Formatter.formatFileSize(this,size):""))
          .setNegativeButton("Отмена",null).setPositiveButton("Скачать",(dialog,which)->{
              try{
                  DownloadManager.Request req=new DownloadManager.Request(Uri.parse(url)).setTitle(name)
                   .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                   .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,name);
                  if(mime!=null)req.setMimeType(mime);
                  if(ua!=null)req.addRequestHeader("User-Agent",ua);
                  getSystemService(DownloadManager.class).enqueue(req);notice("Загрузка добавлена");
              }catch(RuntimeException e){notice("Не удалось начать загрузку");}
          }).show();
    }
    @Override public void onBackPressed(){
        if(video!=null)endVideo();else if(ready)event("back");else super.onBackPressed();
    }
    @Override protected void onPause(){
        paused=true;if(ui!=null)ui.onPause();
        if(shown!=0&&pages.get(shown)!=null)pages.get(shown).view.onPause();
        super.onPause();
    }
    @Override protected void onResume(){
        super.onResume();paused=false;if(ui!=null)ui.onResume();
        if(shown!=0&&pages.get(shown)!=null)pages.get(shown).view.onResume();
    }
    @Override protected void onDestroy(){
        destroying=true;if(startError!=null)startError.dismiss();closePort();endVideo();
        if(chooser!=null){chooser.onReceiveValue(null);chooser=null;}
        for(int key:new ArrayList<>(pages.keySet()))drop(key,false);
        if(ui!=null){root.removeView(ui);ui.destroy();ui=null;}
        super.onDestroy();
    }
}
