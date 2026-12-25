package ru.badgerbrowser.mobile;

import java.io.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public final class FilterTest {
    private static void test(boolean ok,String name){if(!ok)throw new AssertionError(name);}
    public static void main(String[] args) throws Exception {
        Path list=Paths.get(args[0]);
        DomainFilter index;
        try(InputStream f=Files.newInputStream(list)){ index=DomainFilter.read(f); }
        List<String> lines=Files.readAllLines(list,StandardCharsets.UTF_8);
        int n=0;
        for(String h:lines){
            if(h.startsWith("#")||h.isEmpty())continue;
            test(index.matches(h),h);
            test(index.matches("test."+h.toUpperCase(Locale.ROOT)+"."),h);
            n++;
        }
        test(index.count==n,"entry count");
        test(!index.matches("example.org"),"neutral site");
        test(!index.matches("google.com"),"neutral search");
        test(index.matches("g.doubleclick.net"),"known ad host");
        test(DomainFilter.builtIn("doubleclick.net"),"extra domain rule");
        test(DomainFilter.builtIn("foo.adfox.ru"),"bundled rule");
        test(!DomainFilter.builtIn("myadfox.ru"),"partial suffix");
        String fixture="# comment\r\nAds.example.org\r\ntracker.example.net\nlast.example.com";
        DomainFilter check=DomainFilter.read(new ByteArrayInputStream(fixture.getBytes(StandardCharsets.US_ASCII)));
        test(check.count==3,"comments and line endings");
        for(String h:new String[]{"ads.example.org.","a.ads.example.org","tracker.example.net","last.example.com"})
            test(check.matches(h),h);
        for(String h:new String[]{"",null,"other.example.org","myads.example.org","ads.example.org.test","example.net"})
            test(!check.matches(h),h);
        System.out.println("OK "+n+" domains and their subdomains, boundaries, format, built-in rules");
    }
}

