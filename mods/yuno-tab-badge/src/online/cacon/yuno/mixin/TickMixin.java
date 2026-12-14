package online.cacon.yuno.mixin;
import online.cacon.yuno.TabBadge;
import net.minecraft.class_310;import org.spongepowered.asm.mixin.Mixin;import org.spongepowered.asm.mixin.injection.At;import org.spongepowered.asm.mixin.injection.Inject;import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
@Mixin(class_310.class) public abstract class TickMixin {
 @Inject(method="method_1574",at=@At("TAIL")) private void yuno$tick(CallbackInfo ci){TabBadge.tick((class_310)(Object)this);}
}
