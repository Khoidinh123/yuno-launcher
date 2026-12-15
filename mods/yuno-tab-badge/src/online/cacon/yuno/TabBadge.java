package online.cacon.yuno;
import com.google.gson.*;
import java.net.URI;
import java.net.http.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import net.minecraft.class_310;
import net.minecraft.class_640;
import net.minecraft.class_2561;
import net.minecraft.class_2583;
import net.minecraft.class_2960;

public final class TabBadge {
 private static final String BASE="https://cacontaydu-accounts.netlify.app/api/auth/";
 private static final char ICON='\ue0c1';
 private static final class_2583 STYLE=class_2583.field_24360.method_27704(class_2960.method_60655("yuno_badge","icon")).method_36139(0xffffff).method_10982(false).method_10978(false).method_30938(false).method_36140(false).method_36141(false);
 private static final HttpClient HTTP=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).followRedirects(HttpClient.Redirect.NEVER).build();
 private static final ExecutorService IO=Executors.newSingleThreadExecutor(r->{Thread t=new Thread(r,"Yuno-TAB-badge");t.setDaemon(true);return t;});
 private static final AtomicBoolean BUSY=new AtomicBoolean();
 private static volatile Set<String> active=Set.of();
 private static volatile long activeUntil;
 private static volatile String server;
 private static volatile String token,minecraftName;
 private static volatile long tokenExpires;
 private static long nextSync;
 private static int ticks;
 private static boolean launchLoaded,enabled;
 private TabBadge(){}
 private static void load(){
  if(!launchLoaded){
   BadgeHandoff.Launch launch=BadgeHandoff.launch(Path.of(".yuno","badge-launch.json"));
   if(launch!=null){minecraftName=launch.name();enabled=launch.enabled();launchLoaded=true;}
  }
  if(token!=null&&System.currentTimeMillis()<tokenExpires)return;
  Path file=Path.of(".yuno","tab-badge.json");
  BadgeHandoff.Ticket handoff=BadgeHandoff.ticket(file,System.currentTimeMillis());
  if(handoff!=null&&(!launchLoaded||enabled)&&(!launchLoaded||handoff.name().equals(minecraftName))){
   minecraftName=handoff.name();tokenExpires=handoff.expires();token=handoff.token();
   if(!launchLoaded){launchLoaded=true;enabled=true;}
   try{Files.deleteIfExists(file);}catch(Exception ignored){}
  }
 }
 private static void renewGuest()throws Exception{
  JsonObject body=new JsonObject();body.addProperty("minecraftName",minecraftName);
  HttpRequest request=HttpRequest.newBuilder(URI.create(BASE+"badge-guest-start")).timeout(Duration.ofSeconds(8)).header("Content-Type","application/json").header("Origin","https://cacontaydu-accounts.netlify.app").POST(HttpRequest.BodyPublishers.ofString(body.toString())).build();
  HttpResponse<String> response=HTTP.send(request,HttpResponse.BodyHandlers.ofString());
  if(response.statusCode()!=200||response.body().length()>4096)throw new IllegalStateException("Guest session unavailable");
  JsonObject result=JsonParser.parseString(response.body()).getAsJsonObject();String fresh=result.get("badgeToken").getAsString();long expires=result.get("expiresAt").getAsLong();
  if(!fresh.matches("[A-Za-z0-9_-]{43}")||expires<=System.currentTimeMillis())throw new IllegalStateException("Invalid guest session");
  tokenExpires=expires;token=fresh;
 }
 public static void tick(class_310 mc){
  SkinSupport.tick(mc);
  if(++ticks<20)return;ticks=0;
  load();
  if(!launchLoaded||!enabled)return;
  String current=null;List<String> names=new ArrayList<>();
  if(mc.field_1724!=null&&mc.field_1687!=null&&mc.method_1558()!=null&&mc.method_1558().field_3761!=null&&mc.method_1562()!=null){
   String myName=mc.field_1724.method_7334().getName();
   if(myName.equalsIgnoreCase(minecraftName)){
    current=fingerprint(mc.method_1558().field_3761);
    for(class_640 entry:mc.method_1562().method_2880()){
     String name=entry.method_2966().getName();if(name!=null&&name.matches("[A-Za-z0-9_]{1,16}"))names.add(name);
     if(names.size()>=256)break;
    }
   }
  }
  if(!Objects.equals(current,server)){
   final String old=server;server=current;SkinSupport.serverChanged(current);active=Set.of();activeUntil=0;nextSync=0;
   if(old!=null)IO.execute(()->{try{JsonObject b=new JsonObject();b.addProperty("server",old);request("badge-leave",b);}catch(Exception ignored){}});
  }
  if(current==null||System.currentTimeMillis()<nextSync||!BUSY.compareAndSet(false,true))return;
  nextSync=System.currentTimeMillis()+20000;
  final String scope=current;final List<String> players=List.copyOf(names);
  IO.execute(()->{
   try{if(token==null||System.currentTimeMillis()>=tokenExpires)renewGuest();
    JsonObject b=new JsonObject();b.addProperty("server",scope);JsonArray a=new JsonArray();players.forEach(a::add);b.add("names",a);
    JsonObject result=request("badge-sync",b);Set<String> found=new HashSet<>();for(JsonElement e:result.getAsJsonArray("active"))found.add(e.getAsString());
    if(Objects.equals(server,scope)){active=Set.copyOf(found);activeUntil=System.currentTimeMillis()+45000;SkinSupport.sync(scope,result.getAsJsonObject("skins"),token);}
   }catch(Exception ignored){if(System.currentTimeMillis()>activeUntil)active=Set.of();}
   finally{BUSY.set(false);}
  });
 }
 private static JsonObject request(String action,JsonObject body)throws Exception{
  HttpRequest request=HttpRequest.newBuilder(URI.create(BASE+action)).timeout(Duration.ofSeconds(8)).header("Content-Type","application/json").header("Origin","https://cacontaydu-accounts.netlify.app").header("X-Yuno-Badge",token).POST(HttpRequest.BodyPublishers.ofString(body.toString())).build();
  HttpResponse<String> response=HTTP.send(request,HttpResponse.BodyHandlers.ofString());if(response.statusCode()==401){token=null;tokenExpires=0;}if(response.statusCode()!=200||response.body().length()>65536)throw new IllegalStateException("Badge service unavailable");return JsonParser.parseString(response.body()).getAsJsonObject();
 }
 static String fingerprint(String raw){
  String address=raw.trim().toLowerCase(Locale.ROOT);if(address.endsWith(":25565"))address=address.substring(0,address.length()-6);while(address.endsWith("."))address=address.substring(0,address.length()-1);
  try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(address.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}
 }
 public static class_2561 append(class_2561 base,class_640 entry){
  if(base==null||entry==null||!enabled)return base;
  String name=entry.method_2966().getName();
  boolean own=name!=null&&name.equalsIgnoreCase(minecraftName);
  if(name==null||(!own&&(System.currentTimeMillis()>activeUntil||!active.contains(name.toLowerCase(Locale.ROOT)))))return base;
  return base.method_27661().method_10852(class_2561.method_43470(" ").method_27696(class_2583.field_24360)).method_10852(class_2561.method_43470(String.valueOf(ICON)).method_27696(STYLE));
 }
}
