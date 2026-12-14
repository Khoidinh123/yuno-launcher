import java.nio.file.*;import java.util.*;import java.util.jar.*;import java.net.URLClassLoader;import com.google.gson.*;
public class MixinPackageRegression {
 public static void main(String[] args)throws Exception{
  try(JarFile jar=new JarFile(args[0])){
   JsonObject config=JsonParser.parseString(new String(jar.getInputStream(jar.getJarEntry("yuno-badge.mixins.json")).readAllBytes(),java.nio.charset.StandardCharsets.UTF_8)).getAsJsonObject();
   String prefix=config.get("package").getAsString().replace('.','/')+"/";Set<String> expected=new HashSet<>();
   for(String key:List.of("client","mixins","server"))if(config.has(key))for(JsonElement name:config.getAsJsonArray(key))expected.add(prefix+name.getAsString().replace('.','/')+".class");
   if(expected.isEmpty())throw new AssertionError("No mixins configured");
   for(String name:expected)if(jar.getJarEntry(name)==null)throw new AssertionError("Missing mixin "+name);
   for(var e:Collections.list(jar.entries()))if(e.getName().endsWith(".class")&&e.getName().startsWith(prefix)&&!expected.contains(e.getName()))throw new AssertionError("Runtime helper is inside restricted mixin package: "+e.getName());
   if("online/cacon/yuno/TabBadge.class".startsWith(prefix))throw new AssertionError("TabBadge remains inside restricted package");
  }
  try(URLClassLoader loader=new URLClassLoader(new java.net.URL[]{Path.of(args[0]).toUri().toURL()},MixinPackageRegression.class.getClassLoader())){
   Class.forName("online.cacon.yuno.TabBadge",false,loader);
  }
  System.out.println("PASS: every mixin exists, runtime helper is outside the restricted mixin namespace and is linkable");
 }
}
