// Compile this console program together with Shield.cs, without the WinForms host.
using System;
using System.IO;
using System.Diagnostics;
using System.Linq;
using System.Text;
namespace BadgerBrowser {
 static class ShieldTest {
  static void Verify(bool ok,string name){if(!ok)throw new Exception(name);}
  internal static void Main(string[] a){
   var file=a[0];
   var w=Stopwatch.StartNew();
   var s=new Shield{Extra=DomainTable.Read(file)};
   w.Stop();
   Console.WriteLine("Load ms {0:0.00}, base rules {1}, list {2}, list memory {3} bytes",w.Elapsed.TotalMilliseconds,s.Builtin.Count,s.Extra.Count,s.Extra.PayloadBytes);
   var hosts=File.ReadLines(file).Where(h=>h.Length>0&&h[0]!='#').ToArray();
   Verify(hosts.Length==s.Extra.Count&&hosts.Length>0,"incomplete list");
   foreach(var h in hosts)Verify(s.Extra.Matches(h)&&s.Extra.Matches("sub."+h),h);
   Verify(DomainTable.Read("missing-file.txt").Count==0,"no file");
   s.Personal=new DomainTable(Encoding.ASCII.GetBytes("ADS.local.test\r\nnews.ads.test\nEXAMPLE.TEST"));
   Verify(s.Personal.Count==3,"personal");
   const string top="site.test",url="https://site.test/";
   bool Block(string raw,bool doc=false)=>s.Block(raw,top,url,doc);
   foreach(var raw in new[]{"https://click.DOUBLECLICK.net./x","https://sub.ads.local.test/x","https://example.test","http://news.ads.test:8181/ad","https://site.test/pagead/ads?tag=x","https://site.test/ads/vast/preroll","https://site.test/ads/system/context.js","https://ads.googleadservices.com/","https://"+hosts[0]+"/x"})Verify(Block(raw),raw);
   foreach(var raw in new[]{"https://notdoubleclick.net/test","https://doubleclick.net.good.test/","https://site.test/?url=doubleclick.net","https://example.test.good.test","https://site.test/ads/system/context.js.map","https://site.test/pagead/adsettings","https://site.test/article/ads/ads.js","https://site.test/","data:image/png,foo","file:///tmp/x","broken"})Verify(!Block(raw),raw);
   Verify(Block("https://doubleclick.net/frame",true),"cross-site ad frame");
   Verify(!Block("https://site.test/pagead/ads",true),"top document");
   Verify(!s.Block("https://example.test/","example.test","https://example.test/",true),"allow direct visit");
   s.Exceptions.Add(top);Verify(!Block("https://doubleclick.net/a"),"site exception");s.Exceptions.Clear();
   s.Enabled=false;Verify(!Block("https://doubleclick.net/"),"off");s.Enabled=true;
   Verify(Shield.Site("https://пример.рф/")=="xn--e1afmkfd.xn--p1ai","idn");
   Console.WriteLine("Domain and subdomain sweep OK, functional checks OK");
   var urls=Enumerable.Range(0,4096).Select(i=>i%4==0?"https://"+hosts[(i*17)%hosts.Length]+"/x":"https://cdn"+i+".site.test/assets/"+i+".js?x=1").ToArray();
   int run(){int hits=0;for(int i=0;i<204800;i++)if(Block(urls[i%urls.Length]))hits++;return hits;}
   Verify(run()==51200,"warmup");
   for(int n=0;n<7;n++){
    w.Restart();int hits=run();w.Stop();
    Verify(hits==51200,"timed run");Console.WriteLine("204800 decisions in {0:0.00} ms",w.Elapsed.TotalMilliseconds);
   }
  }
 }
}
