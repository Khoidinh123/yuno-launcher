package online.cacon.yuno;
import com.google.gson.*;
import java.net.URI;
import java.net.http.*;
import java.nio.file.*;
import java.io.ByteArrayInputStream;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import net.minecraft.*;

public final class SkinSupport {
 private record Texture(class_2960 id,String model,String hash) {}
 private record Peer(Texture texture,long until) {}
 private static final Map<String,Texture> TEXTURES=new LinkedHashMap<>();
 private static final Map<String,Peer> PEERS=new ConcurrentHashMap<>();
 private static final Set<String> FETCHING=ConcurrentHashMap.newKeySet();
 private static final HttpClient HTTP=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).followRedirects(HttpClient.Redirect.NEVER).build();
 private static boolean loaded;
 private static String ownName;
 private static volatile Texture own;
 private static volatile String currentServer;
 private SkinSupport(){}
 public static void tick(class_310 mc){
  if(loaded)return;loaded=true;
  try{Path file=Path.of(".yuno","skin.json");if(!Files.isRegularFile(file)||Files.size(file)>65536)return;
   JsonObject data=JsonParser.parseString(Files.readString(file)).getAsJsonObject();
   ownName=data.get("minecraftName").getAsString().toLowerCase(Locale.ROOT);
   if(data.has("skin")&&!data.get("skin").isJsonNull()){JsonObject skin=data.getAsJsonObject("skin");byte[] png=decode(skin.get("png").getAsString());own=register(mc,png,skin.get("model").getAsString(),digest(png));}
  }catch(Exception error){System.err.println("[Yuno] Local skin could not be loaded");}
 }
 public static void serverChanged(String server){currentServer=server;PEERS.clear();}
 static void sync(String server,JsonObject skins,String token){
  if(skins==null||!Objects.equals(currentServer,server))return;
  PEERS.keySet().removeIf(name->!skins.has(name));int fetched=0;
  for(var item:skins.entrySet()){
   String name=item.getKey();if(!name.matches("[a-z0-9_]{1,16}")||name.equals(ownName))continue;
   JsonObject meta=item.getValue().getAsJsonObject();String hash=meta.get("hash").getAsString(),model=meta.get("model").getAsString();
   if(!hash.matches("[a-f0-9]{64}")||!Set.of("classic","slim").contains(model))continue;
   Texture cached; synchronized(TEXTURES){cached=TEXTURES.get(hash+model);}
   if(cached!=null){PEERS.put(name,new Peer(cached,System.currentTimeMillis()+45000));continue;}
   if(fetched>=4||!FETCHING.add(hash+model))continue;fetched++;
   try{
    JsonObject body=new JsonObject();body.addProperty("server",server);body.addProperty("name",name);body.addProperty("hash",hash);
    HttpRequest request=HttpRequest.newBuilder(URI.create("https://cacontaydu-accounts.netlify.app/api/auth/badge-skin")).timeout(Duration.ofSeconds(5)).header("Content-Type","application/json").header("Origin","https://cacontaydu-accounts.netlify.app").header("X-Yuno-Badge",token).POST(HttpRequest.BodyPublishers.ofString(body.toString())).build();
    HttpResponse<String> response=HTTP.send(request,HttpResponse.BodyHandlers.ofString());if(response.statusCode()!=200||response.body().length()>34000)continue;
    JsonObject data=JsonParser.parseString(response.body()).getAsJsonObject();byte[] png=decode(data.get("png").getAsString());if(!digest(png).equals(hash))continue;
    class_310 mc=class_310.method_1551();mc.execute(()->{if(!Objects.equals(currentServer,server))return;try{Texture texture=register(mc,png,model,hash);PEERS.put(name,new Peer(texture,System.currentTimeMillis()+45000));}catch(Exception ignored){}});
   }catch(Exception ignored){}finally{FETCHING.remove(hash+model);}
  }
 }
 private static byte[] decode(String value){if(value.length()>32768)throw new IllegalArgumentException();byte[] bytes=Base64.getDecoder().decode(value);if(bytes.length>24576||bytes.length<33)throw new IllegalArgumentException();return bytes;}
 private static String digest(byte[] data)throws Exception{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));}
 private static Texture register(class_310 mc,byte[] png,String model,String hash)throws Exception{
  if(!Set.of("classic","slim").contains(model))throw new IllegalArgumentException();
  synchronized(TEXTURES){Texture cached=TEXTURES.get(hash+model);if(cached!=null)return cached;
   class_1011 image=class_1011.method_4309(new ByteArrayInputStream(png));if(image.method_4307()!=64||image.method_4323()!=64){image.close();throw new IllegalArgumentException();}
   class_2960 id=class_2960.method_60655("yuno_skin",hash+"_"+model);mc.method_1531().method_4616(id,new class_1043(image));Texture result=new Texture(id,model,hash);TEXTURES.put(hash+model,result);
   while(TEXTURES.size()>128){var iterator=TEXTURES.entrySet().iterator();var first=iterator.next();while(first.getValue()==own&&iterator.hasNext())first=iterator.next();if(first.getValue()==own)break;iterator.remove();Texture old=first.getValue();PEERS.entrySet().removeIf(e->e.getValue().texture==old);mc.method_1531().method_4615(old.id);}
   return result;
  }
 }
 public static class_8685 skin(class_8685 base,class_640 entry){
  if(base==null||entry==null||entry.method_2966()==null||entry.method_2966().getName()==null)return base;String name=entry.method_2966().getName().toLowerCase(Locale.ROOT);Texture texture=name.equals(ownName)?own:null;
  if(texture==null){Peer peer=PEERS.get(name);if(peer!=null&&peer.until>System.currentTimeMillis())texture=peer.texture;}
  if(texture==null)return base;
  return new class_8685(texture.id,null,base.comp_1627(),base.comp_1628(),class_8685.class_7920.method_52857(texture.model),false);
 }
}
