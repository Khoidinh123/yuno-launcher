package online.cacon.yuno.mixin;
import online.cacon.yuno.SkinSupport;
import net.minecraft.class_640;
import net.minecraft.class_8685;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
@Mixin(class_640.class) public abstract class SkinMixin {
 @Inject(method="method_52810",at=@At("RETURN"),cancellable=true)
 private void yuno$skin(CallbackInfoReturnable<class_8685> ci){ci.setReturnValue(SkinSupport.skin(ci.getReturnValue(),(class_640)(Object)this));}
}
