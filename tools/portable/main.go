// Portable MGH static server. Go standard library only; no installed runtime.
package main

import (
 "crypto/sha256"
 "flag"
 "fmt"
 "io"
 "log"
 "mime"
 "net"
 "net/http"
 "os"
 "os/exec"
 "path/filepath"
 "strings"
 "time"
)

const origin = "http://localhost:8765"
var buildID = "R12-local"
var client = &http.Client{Timeout: 2*time.Second, Transport: &http.Transport{Proxy:nil}}

func request(path string) ([]byte,error) {
 r,e:=client.Get(origin+path)
 if e!=nil{return nil,e}
 defer r.Body.Close()
 if r.StatusCode!=200{return nil,fmt.Errorf("HTTP %d %s",r.StatusCode,path)}
 return io.ReadAll(io.LimitReader(r.Body, 32<<20))
}
func ready(indexHash [32]byte) bool {
 b,e:=request("/__mgh_ready")
 if e!=nil || string(b)!=buildID {return false}
 b,e=request("/index.html")
 if e!=nil||sha256.Sum256(b)!=indexHash{return false}
 b,e=request("/assets/data/game_data.json")
 return e==nil&&len(b)>100
}
func openBrowser() error {
 // Absolute Windows system path; no external dependencies or shell interpolation.
 return exec.Command(filepath.Join(os.Getenv("SystemRoot"),"System32","rundll32.exe"),"url.dll,FileProtocolHandler",origin+"/index.html").Start()
}
func handler(root string) http.Handler {
 types:=map[string]string{".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".webmanifest":"application/manifest+json",".webp":"image/webp",".png":"image/png",".mp3":"audio/mpeg",".ogg":"audio/ogg",".svg":"image/svg+xml"}
 return http.HandlerFunc(func(w http.ResponseWriter,r *http.Request){
  switch strings.ToLower(r.Host){case "localhost:8765","127.0.0.1:8765","[::1]:8765":default:http.Error(w,"Local host only",403);return}
  if r.Method!="GET"&&r.Method!="HEAD"{w.Header().Set("Allow","GET, HEAD");http.Error(w,"Read only",405);return}
  w.Header().Set("X-Content-Type-Options","nosniff")
  w.Header().Set("Cache-Control","no-cache")
  p:=r.URL.Path
  if p=="/__mgh_ready"{w.Header().Set("Content-Type","text/plain");fmt.Fprint(w,buildID);return}
  if p=="/"{p="/index.html"}
  if strings.ContainsAny(p,"\\:\x00") {http.NotFound(w,r);return}
  for _,part:=range strings.Split(strings.TrimPrefix(p,"/"),"/"){if part==""||strings.HasPrefix(part,"."){http.NotFound(w,r);return}}
  allowed:=p=="/index.html"||p=="/sw.js"||p=="/manifest.webmanifest"
  for _,prefix:=range []string{"/assets/","/css/","/js/","/icons/"}{allowed=allowed||strings.HasPrefix(p,prefix)}
  if !allowed{http.NotFound(w,r);return}
  name:=filepath.Join(root,filepath.FromSlash(strings.TrimPrefix(p,"/")))
  resolved,e:=filepath.EvalSymlinks(name)
  if e!=nil{http.NotFound(w,r);return}
  rel,e:=filepath.Rel(root,resolved)
  if e!=nil||rel==".."||strings.HasPrefix(rel,".."+string(os.PathSeparator)){http.NotFound(w,r);return}
  f,e:=os.Open(resolved);if e!=nil{http.NotFound(w,r);return};defer f.Close()
  info,e:=f.Stat();if e!=nil||!info.Mode().IsRegular(){http.NotFound(w,r);return}
  ext:=strings.ToLower(filepath.Ext(name));typ:=types[ext]
  if typ==""{typ=mime.TypeByExtension(ext)}
  if typ==""{typ="application/octet-stream"}
  w.Header().Set("Content-Type",typ)
  http.ServeContent(w,r,info.Name(),info.ModTime(),f)
 })
}
func run(noBrowser bool) error {
 exe,e:=os.Executable();if e!=nil{return e}
 root,e:=filepath.EvalSymlinks(filepath.Dir(exe));if e!=nil{return e}
 index,e:=os.ReadFile(filepath.Join(root,"index.html"))
 if e!=nil{return fmt.Errorf("Khong tim thay index.html. Hay giai nen TOAN BO ZIP: %w",e)}
 for _,p:=range []string{"assets/data/game_data.json","assets/data/native_campaign_r10.json","assets/data/native_combat_r9.json","assets/data/native_items_r81.json","assets/data/native_heroes_r82.json","assets/data/roles_meta.json","assets/data/particles.json","js/main.js","css/theme.css","sw.js"}{
  if st,err:=os.Stat(filepath.Join(root,filepath.FromSlash(p)));err!=nil||!st.Mode().IsRegular()||st.Size()==0{return fmt.Errorf("Thieu file %s. Hay giai nen lai ZIP.",p)}
 }
 hash:=sha256.Sum256(index)
 if ready(hash){
  fmt.Println("MGH da chay:",origin+"/index.html")
  if !noBrowser{return openBrowser()};return nil
 }
 l4,e:=net.Listen("tcp4","127.0.0.1:8765")
 if e!=nil{return fmt.Errorf("Cong 8765 dang duoc su dung. Dong launcher MGH cu hoac chuong trinh dang dung cong nay. Khong doi cong de bao toan Save: %w",e)}
 defer l4.Close()
 l6,e:=net.Listen("tcp6","[::1]:8765")
 if e!=nil{
  // IPv6 disabled is fine; an occupied IPv6 port is not.
  c,err:=net.DialTimeout("tcp6","[::1]:8765",500*time.Millisecond)
  if err==nil{c.Close();return fmt.Errorf("Cong localhost IPv6 8765 dang duoc su dung. Dong chuong trinh cu.")}
 }else{defer l6.Close()}
 srv:=&http.Server{Handler:handler(root),ReadHeaderTimeout:5*time.Second,IdleTimeout:30*time.Second,MaxHeaderBytes:16384}
 errors:=make(chan error,2)
 go func(){errors<-srv.Serve(l4)}()
 if l6!=nil{go func(){errors<-srv.Serve(l6)}()}
 deadline:=time.Now().Add(10*time.Second)
 for !ready(hash){
  if time.Now().After(deadline){srv.Close();return fmt.Errorf("May chu chua san sang. Kiem tra cong 8765 va thu muc game.")}
  time.Sleep(100*time.Millisecond)
 }
 fmt.Println("READY",origin+"/index.html",buildID)
 fmt.Println("Giu cua so nay khi choi. Dong cua so de tat game server.")
 if !noBrowser{if e:=openBrowser();e!=nil{fmt.Println("Mo trinh duyet thu cong:",origin+"/index.html",e)}}
 return <-errors
}
func main(){
 noBrowser:=flag.Bool("no-browser",false,"CI: run server only")
 flag.Parse()
 log.SetFlags(0)
 if e:=run(*noBrowser);e!=nil{fmt.Println("LOI:",e);if !*noBrowser{fmt.Println("Nhan Enter de dong.");fmt.Scanln()};os.Exit(1)}
}
