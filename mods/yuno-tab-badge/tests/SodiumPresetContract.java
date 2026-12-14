import com.google.gson.*;
import java.lang.reflect.*;
public class SodiumPresetContract {
 public static void main(String[] args)throws Exception{
  Gson gson=new GsonBuilder().setFieldNamingPolicy(FieldNamingPolicy.LOWER_CASE_WITH_UNDERSCORES).create();
  check(gson,"net.caffeinemc.mods.sodium.client.gui.SodiumGameOptions$PerformanceSettings","useNoErrorGLContext","use_no_error_g_l_context");
  check(gson,"me.flashyreese.mods.sodiumextra.client.gui.SodiumExtraGameOptions$ExtraSettings","showFPSExtended","show_f_p_s_extended");
  Class<?> quality=Class.forName("net.caffeinemc.mods.sodium.client.gui.SodiumGameOptions$QualitySettings");
  Object result=gson.fromJson("{\"weather_quality\":\"FAST\",\"leaves_quality\":\"FAST\",\"enable_vignette\":true}",quality);
  if(!quality.getField("weatherQuality").get(result).toString().equals("FAST"))throw new AssertionError("Graphics enum rejected");
  System.out.println("PASS: installed Sodium/Sodium Extra accept preset keys and graphics enum");
 }
 static void check(Gson gson,String type,String field,String key)throws Exception{
  Class<?> cls=Class.forName(type);Object obj=cls.getConstructor().newInstance();Field value=cls.getField(field);value.setBoolean(obj,false);
  Object roundTrip=gson.fromJson("{\""+key+"\":true}",cls);
  if(!value.getBoolean(roundTrip))throw new AssertionError(key+" not recognized");
 }
}
