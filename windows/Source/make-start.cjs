// Build the file:// version from the same UI resources as the native executable.
const fs=require("fs"),dir="ui/";
const read=s=>fs.readFileSync(dir+s,'utf8');
const types={png:'image/png',ttf:'font/ttf',woff2:'font/woff2',svg:'image/svg+xml',webp:'image/webp'};
const data=f=>'data:'+types[f.split('.').pop()]+';base64,'+fs.readFileSync(dir+f).toString('base64');
const inline=s=>s.replace(/\b(?:mark\.png|\d+\.ttf|[a-z]+\.woff2|[a-z]+\.webp)\b/g,f=>fs.existsSync(dir+f)?data(f):f);
const css=inline(read("style.css")+'\n'+read("skin.css"));
const script=inline([read("icons.js"),read("deck.js"),read("organize.js"),read("tools.js"),read("skin.js"),read("browser.js")].join('\n'));
const csp="default-src 'none'; font-src data:; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
const html=inline(read('index.html')).replace('<link rel="stylesheet" href="skin.css">','').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>').replace(/<script defer.*?<\/script>\n/g,'').replace('</body>',()=>'<script>\n'+script.replace(/<\/script/gi,'<\\/script')+'\n</script>\n</body>').replace('<title>BadgerBrowser</title>','<meta http-equiv="Content-Security-Policy" content="'+csp+'"><title>BadgerBrowser · Старт</title>');
const license=['Manrope','Orbitron','Onest'].map(name=>fs.readFileSync('../Licenses/'+name+'.txt','utf8')).join('\n');
fs.writeFileSync(process.argv[2]||'BadgerStart-0.7.html',html+'\n<!-- Fonts\n'+license+'-->\n');
