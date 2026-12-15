package online.cacon.yuno;
import com.google.gson.*;
import java.nio.file.*;
import java.util.Locale;

public final class BadgeHandoff {
 public record Launch(String name, boolean enabled) {}
 public record Ticket(String name, String token, long expires) {}
 private BadgeHandoff() {}
 public static Launch launch(Path file) {
  try {
   if(!Files.isRegularFile(file)||Files.size(file)>4096)return null;
   JsonObject value=JsonParser.parseString(Files.readString(file)).getAsJsonObject();
   String name=value.get("minecraftName").getAsString();
   if(!name.matches("[A-Za-z0-9_]{1,16}")||!value.has("enabled")||!value.get("enabled").isJsonPrimitive()||!value.getAsJsonPrimitive("enabled").isBoolean())return null;
   return new Launch(name.toLowerCase(Locale.ROOT),value.get("enabled").getAsBoolean());
  }catch(Exception ignored){return null;}
 }
 public static Ticket ticket(Path file,long now) {
  try {
   if(!Files.isRegularFile(file)||Files.size(file)>4096)return null;
   JsonObject value=JsonParser.parseString(Files.readString(file)).getAsJsonObject();
   long age=now-value.get("issuedAt").getAsLong(),expires=value.get("expiresAt").getAsLong();
   String name=value.get("minecraftName").getAsString(),token=value.get("badgeToken").getAsString();
   if(age< -60000||age>600000||expires<=now||!name.matches("[A-Za-z0-9_]{1,16}")||!token.matches("[A-Za-z0-9_-]{43}"))return null;
   return new Ticket(name.toLowerCase(Locale.ROOT),token,expires);
  }catch(Exception ignored){return null;}
 }
}
