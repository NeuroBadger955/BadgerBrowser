package ru.badgerbrowser.mobile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;

/** Immutable suffix index. One data buffer and an open-addressing table of offsets. */
final class DomainFilter {
    private final byte[] data;
    private final int[] offsets;
    final int count;
    private static int mix(int h,int b) { return h*31+b; }
    private DomainFilter(byte[] bytes,int lines) {
        data=bytes;
        int n=16, entries=0;
        while (n<2*lines) n<<=1;
        offsets=new int[n];
        for (int p=0; p<data.length;) {
            int end=p;
            while(end<data.length && data[end]>13) end++;
            if(end-p>=3&&end-p<=253&&data[p]!='#'){
                boolean valid=true,dot=false;int h=17;
                for(int i=end-1;i>=p;i--){
                    int b=data[i];
                    if(b>='A'&&b<='Z')data[i]=(byte)(b+=32);
                    if(b=='.')dot=true;
                    else if(!(b>='a'&&b<='z'||b>='0'&&b<='9'||b=='-')){valid=false;break;}
                    h=mix(h,b);
                }
                if(valid&&dot){
                    int k=h&(n-1);
                    while(offsets[k]!=0)k=(k+1)&(n-1);
                    offsets[k]=p+1;entries++;
                }
            }
            p=end+1;
        }
        count=entries;
    }
    static DomainFilter read(InputStream source) throws IOException {
        ByteArrayOutputStream out=new ByteArrayOutputStream(2200000);
        int n,lines=1;byte[] buf=new byte[32768];
        while((n=source.read(buf))!=-1) {
            if(out.size()+n>4194304)throw new IOException("Rule list too large");
            for(int i=0;i<n;i++)if(buf[i]=='\n'||buf[i]=='\r')lines++;
            out.write(buf,0,n);
        }
        return new DomainFilter(out.toByteArray(),lines);
    }
    boolean matches(String input){
        String host=canonical(input);
        int h=17,mask=offsets.length-1;
        for(int i=host.length()-1;i>=0;i--){
            h=mix(h,host.charAt(i));
            if(i!=0&&host.charAt(i-1)!='.')continue;
            for(int slot=h&mask;offsets[slot]!=0;slot=(slot+1)&mask){
                int j=offsets[slot]-1,k=i;
                while(k<host.length()&&j<data.length&&data[j]==host.charAt(k)){j++;k++;}
                if(k==host.length()&&(j==data.length||data[j]<=13))return true;
            }
        }
        return false;
    }
    static String canonical(String s){
        if(s==null)return "";
        String str=s.toLowerCase(Locale.ROOT);
        return str.endsWith(".")?str.substring(0,str.length()-1):str;
    }
    static boolean family(String host,String parent){
        return host.equals(parent)||host.endsWith("."+parent);
    }
    static boolean builtIn(String h){
        return family(h,"doubleclick.net")||family(h,"googlesyndication.com")||
            family(h,"adservice.google.com")||family(h,"adfox.ru")||family(h,"adnxs.com")||
            family(h,"adsrvr.org")||family(h,"criteo.com")||family(h,"ads.yahoo.com")||
            family(h,"an.yandex.ru")||family(h,"ads.vk.com")||family(h,"taboola.com");
    }
}

