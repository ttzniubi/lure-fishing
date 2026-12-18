package cn.lurefishing.app;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.net.Uri;
import android.content.Intent;
import androidx.webkit.WebViewAssetLoader;
public class MainActivity extends Activity {
 private Uri camera;
 private WebView web;private ValueCallback<Uri[]> files;
 @Override public void onCreate(Bundle state){super.onCreate(state);
 getWindow().setStatusBarColor(0xff09191f);getWindow().setNavigationBarColor(0xff09191f);
 web=new WebView(this);setContentView(web);
 WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setDatabaseEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
 WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
 web.setWebViewClient(new WebViewClient(){
  @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){return loader.shouldInterceptRequest(req.getUrl());}
  @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){Uri u=r.getUrl();if("appassets.androidplatform.net".equals(u.getHost()))return false;if("https".equals(u.getScheme())){try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}}return true;}
 });
 web.setWebChromeClient(new WebChromeClient(){
  @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){if(files!=null)files.onReceiveValue(null);files=cb;try{Intent in=p.createIntent();in.addCategory(Intent.CATEGORY_OPENABLE);
  camera=null;
  boolean photo=false;
  for(String mime:p.getAcceptTypes()) if(mime.startsWith("image/"))photo=true;
  Intent picker=Intent.createChooser(in,"选择照片或文件");
  if(photo){
   try{
    java.io.File folder=new java.io.File(getCacheDir(),"capture");
    folder.mkdirs();
    java.io.File[] older=folder.listFiles();
    if(older!=null)for(java.io.File item:older)if(item.getName().startsWith("fish-")&&item.lastModified()<System.currentTimeMillis()-86400000L)item.delete();
    java.io.File dest=java.io.File.createTempFile("fish-",".jpg",folder);
    camera=androidx.core.content.FileProvider.getUriForFile(MainActivity.this,"cn.lurefishing.app.capture",dest);
    Intent shot=new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
    shot.putExtra(android.provider.MediaStore.EXTRA_OUTPUT,camera);
    shot.setClipData(android.content.ClipData.newRawUri("photo",camera));
    shot.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
    picker.putExtra(Intent.EXTRA_INITIAL_INTENTS,new Intent[]{shot});
   }catch(Exception ignored){camera=null;}
  }
  startActivityForResult(picker,77);return true;}catch(Exception e){files=null;return false;}}
 });
 web.loadUrl("https://appassets.androidplatform.net/assets/index.html");
 }
 @Override protected void onActivityResult(int req,int result,Intent data){super.onActivityResult(req,result,data);if(req==77&&files!=null){Uri[] picked=WebChromeClient.FileChooserParams.parseResult(result,data);
 if(result==RESULT_OK&&camera!=null&&(picked==null||picked.length==0))picked=new Uri[]{camera};
 files.onReceiveValue(picked);files=null;camera=null;}}
 @Override public void onBackPressed(){web.evaluateJavascript("(function(){var d=document.querySelector('#account-screen .account-close,dialog[open] .modal-header button');if(d){d.click();return}if(location.hash!=='#/home'){location.hash='/home';return}history.back()})()",null);}
 @Override protected void onDestroy(){if(files!=null)files.onReceiveValue(null);web.destroy();super.onDestroy();}
}
