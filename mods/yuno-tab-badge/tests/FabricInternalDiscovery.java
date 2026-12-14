import java.nio.file.*;import java.lang.reflect.Proxy;import java.util.*;
import net.fabricmc.loader.impl.FabricLoaderImpl;import net.fabricmc.loader.impl.game.GameProvider;import net.fabricmc.loader.impl.discovery.ArgumentModCandidateFinder;import net.fabricmc.loader.impl.util.Arguments;
public class FabricInternalDiscovery {
 public static void main(String[] args)throws Exception{
  Path component=Path.of(args[0]).toAbsolutePath().normalize();List<Path>found=new ArrayList<>();
  GameProvider provider=(GameProvider)Proxy.newProxyInstance(GameProvider.class.getClassLoader(),new Class[]{GameProvider.class},(proxy,method,values)->{
   if(method.getName().equals("getArguments"))return new Arguments();
   if(method.getReturnType()==boolean.class)return false;
   if(method.getReturnType()==int.class)return 0;
   if(method.getReturnType()==String.class)return "Yuno support discovery test";
   if(method.getReturnType()==Path.class)return Path.of(".");
   if(Collection.class.isAssignableFrom(method.getReturnType()))return List.of();
   return null;
  });
  FabricLoaderImpl.INSTANCE.setGameProvider(provider);
  System.setProperty("fabric.addMods",component.toString());
  new ArgumentModCandidateFinder(false).findCandidates((paths,remap)->found.addAll(paths));
  if(found.stream().noneMatch(p->p.toAbsolutePath().normalize().equals(component)))throw new AssertionError("Internal component was not discovered");
  if(component.getParent().getFileName().toString().equals("mods"))throw new AssertionError("Test component is in mods");
  System.out.println("PASS: real Fabric Loader discovered launcher component outside mods via fabric.addMods");
 }
}
