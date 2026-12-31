/* Tracepoint for PC. A window for the live site, so the app always has the newest tools and camera lists.
   The page gets no access to the computer: it runs sandboxed, and any other site opens in the normal browser. */
const {app,BrowserWindow,Menu,shell,session}=require('electron'),path=require('path'),fs=require('fs');
const HOME='https://project-tracepoint.pages.dev/',ORIGIN=new URL(HOME).origin;
const ours=u=>{try{return new URL(u).origin===ORIGIN}catch{return false}};
const outside=u=>{try{if(['https:','http:','mailto:'].includes(new URL(u).protocol))shell.openExternal(u)}catch{}};
let win;
const file=()=>path.join(app.getPath('userData'),'window.json');
const saved=()=>{try{const s=JSON.parse(fs.readFileSync(file(),'utf8'));return s.width>=600&&s.height>=500?s:{}}catch{return{}}};

function open(){
  const s=saved();
  win=new BrowserWindow({width:s.width||1360,height:s.height||860,minWidth:420,minHeight:560,show:false,backgroundColor:'#060607',title:'Tracepoint',icon:path.join(__dirname,'icon.png'),autoHideMenuBar:true,
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,webviewTag:false,spellcheck:false}});
  if(s.max)win.maximize();
  win.once('ready-to-show',()=>win.show());
  win.on('close',()=>{try{fs.writeFileSync(file(),JSON.stringify({...win.getNormalBounds(),max:win.isMaximized()}))}catch{}});
  const w=win.webContents;
  w.setWindowOpenHandler(({url})=>{outside(url);return{action:'deny'}});
  for(const n of['will-navigate','will-redirect'])w.on(n,(e,u)=>{const url=e.url||u;if(e.isMainFrame!==false&&!ours(url)&&!url.startsWith('file:')){e.preventDefault();outside(url)}});
  w.on('did-fail-load',(e,code,text,url,main)=>{if(main&&code!==-3)win.loadFile('offline.html')});
  win.loadURL(HOME);
}
const go=d=>{const h=win?.webContents.navigationHistory;if(d<0?h?.canGoBack():h?.canGoForward())d<0?h.goBack():h.goForward()};
const menu=()=>Menu.buildFromTemplate([
  {label:'Tracepoint',submenu:[{label:'Home',accelerator:'Alt+Home',click:()=>win.loadURL(HOME)},{label:'Reload',accelerator:'CmdOrCtrl+R',click:()=>ours(win.webContents.getURL())?win.reload():win.loadURL(HOME)},{type:'separator'},{role:'quit'}]},
  {role:'editMenu'},
  {label:'View',submenu:[{label:'Back',accelerator:'Alt+Left',click:()=>go(-1)},{label:'Forward',accelerator:'Alt+Right',click:()=>go(1)},{type:'separator'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{type:'separator'},{role:'togglefullscreen'}]},
  {label:'Help',submenu:[{label:'Project page on GitHub',click:()=>outside('https://github.com/NexusOsint/Project-Tracepoint-')},{label:'Terms and conditions',click:()=>outside(HOME+'terms')},{label:'Version '+app.getVersion(),enabled:false}]}]);

if(!app.requestSingleInstanceLock())app.quit();
else{
  app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
  app.whenReady().then(()=>{
    /* Only these permissions, and only for Tracepoint. Camera, microphone and the rest stay off. */
    const ok=new Set(['clipboard-sanitized-write','fullscreen']);
    session.defaultSession.setPermissionRequestHandler((w,p,cb,d)=>cb(ok.has(p)&&ours(d.requestingUrl||w.getURL())));
    session.defaultSession.setPermissionCheckHandler((w,p,o)=>ok.has(p)&&ours(o));
    Menu.setApplicationMenu(menu());open();
  });
  app.on('window-all-closed',()=>app.quit());
}
