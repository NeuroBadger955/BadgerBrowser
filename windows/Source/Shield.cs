using System;
using System.IO;
using System.Text;
using System.Collections.Generic;

namespace BadgerBrowser {
    // Open-addressed table of byte offsets, not a dictionary of allocated strings.
    // The hash only selects the slot. Every hit is verified byte-for-byte.
    internal sealed class DomainTable {
        readonly byte[] data;
        readonly int[] offsets;
        internal readonly int Count;
        internal int PayloadBytes => data.Length+offsets.Length*4;
        static int Mix(int h,int c)=>unchecked((h^c)*16777619);
        internal DomainTable(byte[] input) {
            data=input;
            int lines=1;
            foreach(byte c in data)if(c==10)lines++;
            if(lines>220000)throw new InvalidDataException();
            int n=16;
            while(n<lines*2)n*=2;
            offsets=new int[n];
            int start=0;
            while(start<data.Length){
                int end=start;
                while(end<data.Length&&data[end]>13)end++;
                if(end-start>=3&&end-start<=253&&data[start]!='#'){
                    int hash=17;bool valid=true,dot=false;
                    for(int i=end-1;i>=start;i--){
                        int b=data[i];
                        if(b>='A'&&b<='Z')data[i]=(byte)(b+=32);
                        if(b=='.')dot=true;
                        else if(!(b>='a'&&b<='z'||b>='0'&&b<='9'||b=='-')){valid=false;break;}
                        hash=Mix(hash,b);
                    }
                    if(valid&&dot){
                        int pos=hash&(n-1);
                        while(offsets[pos]!=0)pos=(pos+1)&(n-1);
                        offsets[pos]=start+1;Count++;
                    }
                }
                start=end+1;
            }
        }
        internal bool Matches(string host) {
            int hash=17;
            for(int i=host.Length-1;i>=0;i--){
                hash=Mix(hash,host[i]);
                if(i!=0&&host[i-1]!='.')continue;
                int p=hash&(offsets.Length-1);
                for(;offsets[p]!=0;p=(p+1)&(offsets.Length-1)){
                    int j=offsets[p]-1,k=i;
                    while(k<host.Length&&j<data.Length&&data[j]==host[k]){j++;k++;}
                    if(k==host.Length&&(j==data.Length||data[j]<=13))return true;
                }
            }
            return false;
        }
        internal static DomainTable Read(string file){
            try{
                if(new FileInfo(file).Length<=4*1024*1024)return new DomainTable(File.ReadAllBytes(file));
            }catch(IOException){}catch(UnauthorizedAccessException){}catch(InvalidDataException){}
            return new DomainTable(new byte[0]);
        }
    }

    internal sealed class Shield {
        const string CoreNames=@"doubleclick.net
googlesyndication.com
googleadservices.com
googletagservices.com
adservice.google.com
adservice.google.ru
adservice.google.co.uk
ads.youtube.com
ads.yahoo.com
ads.twitter.com
ads.linkedin.com
ads.reddit.com
ads.tiktok.com
adnxs.com
adsrvr.org
rubiconproject.com
openx.net
pubmatic.com
smartadserver.com
moatads.com
amazon-adsystem.com
adform.net
criteo.com
criteo.net
casalemedia.com
indexww.com
adsafeprotected.com
yieldmo.com
taboola.com
outbrain.com
mgid.com
revcontent.com
adroll.com
bidswitch.net
betweendigital.com
adriver.ru
adfox.ru
an.yandex.ru
an.yandex.net
yabs.yandex.ru
bs.yandex.ru
ads.vk.com
ads.vk.ru
ads.mail.ru
target.my.com
relap.io
marketgid.com
ad.sape.ru
adfox.yandex.ru
admanmedia.com
adserver.unityads.unity3d.com
unityads.unity3d.com
admob.com
applovin.com
popads.net
popcash.net
propellerads.com
trafficjunky.net
adsterra.com
bidvertiser.com
adskeeper.com
smartclip.net
teads.tv
media.net
advertising.com
ad.foxnetworks.com
adserver.adtech.de
adfox.net
ads.bing.com
ads.twitch.tv
amazonadsi-a.akamaihd.net
adsrvr.net
ad.trafficjunky.net
ssp.rambler.ru
begun.ru
directadvert.ru
hybrid.ai
adrcdn.com
adfinity.pro
cdn.adlook.me
ads.digitalcaramel.com
admediator.ru
ad.rambler.ru
rtb.mts.ru
ad.mail.ru";
        internal readonly DomainTable Builtin=new DomainTable(Encoding.ASCII.GetBytes(CoreNames));
        internal DomainTable Extra=new DomainTable(new byte[0]);
        internal DomainTable Personal=new DomainTable(new byte[0]);
        internal readonly HashSet<string> Exceptions=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        internal bool Enabled=true,Cosmetic=true;
        internal bool Active(string site)=>Enabled&&site.Length>0&&!Exceptions.Contains(site);
        internal static string Site(string raw){
            if(!Uri.TryCreate(raw,UriKind.Absolute,out var u)||(u.Scheme!="http"&&u.Scheme!="https"))return "";
            try{return u.IdnHost.TrimEnd('.').ToLowerInvariant();}catch(UriFormatException){return "";}
        }
        static readonly string[] paths={
            "/pagead/ads", "/pagead/js/adsbygoogle.js", "/pagead/1p-user-list/",
            "/ads/system/context.js", "/ads/system/ads.js", "/adsbygoogle.js", "/adfox/loader.js",
            "/api/stats/ads", "/api/ads/serve", "/adserver/serve/", "/adserver/ads/",
            "/gampad/ads", "/adverts/serve/", "/cdn-cgi/ads/", "/ads/ads.js",
            "/ads/prebid.js", "/advertising/adserver/", "/adservice/serve/", "/adserver/banner/",
            "/ads/vast/", "/ads/preroll/", "/ad/serve/", "/adfox/prepare"
        };
        static bool AdPath(string path){
            if(path.Length<4)return false;
            foreach(string prefix in paths){
                if(!path.StartsWith(prefix,StringComparison.OrdinalIgnoreCase))continue;
                if(prefix.EndsWith("/",StringComparison.Ordinal)||path.Length==prefix.Length||path[prefix.Length]=='/')return true;
            }
            return false;
        }
        // No broad substring tests on query parameters, no page-body inspection.
        internal bool Block(string raw,string top,string topUrl,bool document){
            if(!Active(top)||raw==null||raw.Length>65536)return false;
            if(document&&String.Equals(raw,topUrl,StringComparison.Ordinal))return false;
            if(!Uri.TryCreate(raw,UriKind.Absolute,out var u)||(u.Scheme!="http"&&u.Scheme!="https"))return false;
            string domain;
            try{domain=u.IdnHost.TrimEnd('.').ToLowerInvariant();}catch(UriFormatException){return false;}
            if(domain.Length==0||domain.Length>253)return false;
            if(domain!=top&&(Builtin.Matches(domain)||Extra.Matches(domain)||Personal.Matches(domain)))return true;
            return !document&&AdPath(u.AbsolutePath);
        }
        internal const string HideScript=@"(()=>{
          if(!document.documentElement||document.getElementById('bb-shield-style-04'))return;
          const s=document.createElement('style');s.id='bb-shield-style-04';
          s.textContent='ins.adsbygoogle,[data-ad-slot][data-ad-client],.adsbygoogle,.ad-banner,.advertisement-banner,.adsbox,.advertisement-slot,.ad-slot,.ad-container,.ad-wrapper,#ad_banner,#ad-container,#ad-top,#ad-bottom,[id^=div-gpt-ad-],[id^=google_ads_iframe_],[id^=yandex_rtb_],[id^=adfox_],[id^=adfox-],[data-adfox-id],[data-advertisement-id],ytd-ad-slot-renderer,ytd-display-ad-renderer,ytd-promoted-sparkles-web-renderer,ytd-in-feed-ad-layout-renderer,ytd-companion-slot-renderer,.ytp-ad-overlay-container,.ytp-ad-image-overlay,iframe[src*=""doubleclick.net/""],iframe[src*=""googlesyndication.com/""]{display:none!important}';
          (document.head||document.documentElement).appendChild(s);
        })()";
        internal const string ShowScript="document.querySelector('style#bb-shield-style-04')?.remove()";
    }
}
