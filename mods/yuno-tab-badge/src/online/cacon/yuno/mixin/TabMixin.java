package online.cacon.yuno.mixin;
import online.cacon.yuno.TabBadge;
import net.minecraft.class_355;import net.minecraft.class_640;import net.minecraft.class_2561;
import org.spongepowered.asm.mixin.Mixin;import org.spongepowered.asm.mixin.injection.At;import org.spongepowered.asm.mixin.injection.Inject;import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
@Mixin(class_355.class) public abstract class TabMixin {
 @Inject(method="method_1918",at=@At("RETURN"),cancellable=true) private void yuno$badge(class_640 entry,CallbackInfoReturnable<class_2561> result){result.setReturnValue(TabBadge.append(result.getReturnValue(),entry));}
}
