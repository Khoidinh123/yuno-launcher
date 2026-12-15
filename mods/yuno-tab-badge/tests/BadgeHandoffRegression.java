import java.nio.file.*;
import online.cacon.yuno.BadgeHandoff;
public class BadgeHandoffRegression {
 public static void main(String[] args)throws Exception{
  Path root=Files.createTempDirectory("yuno-handoff-test"),launch=root.resolve("launch.json"),ticket=root.resolve("ticket.json");long now=System.currentTimeMillis();String token="A".repeat(43);
  if(BadgeHandoff.launch(launch)!=null)throw new AssertionError("Missing file must remain retryable");
  Files.writeString(launch,"{");if(BadgeHandoff.launch(launch)!=null)throw new AssertionError("Partial handoff accepted");
  Files.writeString(launch,"{\"minecraftName\":\"Fishcon\",\"enabled\":true}");
  for(int run=0;run<2;run++)if(!BadgeHandoff.launch(launch).enabled()||!BadgeHandoff.launch(launch).name().equals("fishcon"))throw new AssertionError("Relaunch lost identity");
  Files.writeString(ticket,"{\"minecraftName\":\"Fishcon\",\"badgeToken\":\""+token+"\",\"issuedAt\":"+now+",\"expiresAt\":"+(now+120000)+"}");
  if(BadgeHandoff.ticket(ticket,now)==null)throw new AssertionError("Fresh ticket rejected");
  Files.delete(ticket);if(BadgeHandoff.launch(launch)==null)throw new AssertionError("Consuming ticket broke restart bootstrap");
  Files.writeString(launch,"{\"minecraftName\":\"Fishcon\",\"enabled\":false}");if(BadgeHandoff.launch(launch).enabled())throw new AssertionError("Disable ignored");
  Files.writeString(launch,"{\"minecraftName\":\"Fishcon\",\"enabled\":\"true\"}");if(BadgeHandoff.launch(launch)!=null)throw new AssertionError("Invalid preference accepted");
  Files.delete(launch);Files.delete(root);System.out.println("PASS: missing/partial handoff retry, repeated launch, consumed ticket recovery, explicit disable");
 }
}
