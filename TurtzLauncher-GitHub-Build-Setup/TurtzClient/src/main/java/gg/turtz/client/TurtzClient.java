package gg.turtz.client;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.math.MathHelper;
import org.lwjgl.glfw.GLFW;
import java.time.LocalTime;
import java.util.ArrayDeque;
import java.util.Deque;
import java.time.format.DateTimeFormatter;

public final class TurtzClient implements ClientModInitializer {
    private static final DateTimeFormatter CLOCK = DateTimeFormatter.ofPattern("HH:mm:ss");
    private static KeyBinding toggleHudKey, toggleCoordinatesKey, toggleKeystrokesKey, zoomKey, toggleSprintKey;
    private static boolean hudEnabled = true, coordinatesEnabled = true, keystrokesEnabled = true;
    private static boolean sprintEnabled, zooming;
    private static double previousFov = 70;
    private static final Deque<Long> leftClicks = new ArrayDeque<>();
    private static final Deque<Long> rightClicks = new ArrayDeque<>();
    private static boolean leftWasDown, rightWasDown;

    @Override
    public void onInitializeClient() {
        toggleHudKey = register("key.turtzclient.toggle_hud", GLFW.GLFW_KEY_F6);
        toggleCoordinatesKey = register("key.turtzclient.toggle_coordinates", GLFW.GLFW_KEY_F7);
        toggleKeystrokesKey = register("key.turtzclient.toggle_keystrokes", GLFW.GLFW_KEY_F8);
        zoomKey = register("key.turtzclient.zoom", GLFW.GLFW_KEY_C);
        toggleSprintKey = register("key.turtzclient.toggle_sprint", GLFW.GLFW_KEY_V);
        ClientTickEvents.END_CLIENT_TICK.register(TurtzClient::tick);
        HudRenderCallback.EVENT.register((drawContext, tickCounter) -> renderHud(MinecraftClient.getInstance(), drawContext));
    }

    private static KeyBinding register(String translationKey, int keyCode) {
        return KeyBindingHelper.registerKeyBinding(new KeyBinding(translationKey, InputUtil.Type.KEYSYM, keyCode, "key.categories.misc"));
    }

    private static void tick(MinecraftClient client) {
        while (toggleHudKey.wasPressed()) hudEnabled = !hudEnabled;
        while (toggleCoordinatesKey.wasPressed()) coordinatesEnabled = !coordinatesEnabled;
        while (toggleKeystrokesKey.wasPressed()) keystrokesEnabled = !keystrokesEnabled;
        while (toggleSprintKey.wasPressed()) sprintEnabled = !sprintEnabled;
        boolean wantsZoom = zoomKey.isPressed() && client.player != null;
        if (wantsZoom && !zooming) {
            previousFov = client.options.getFov().getValue();
            client.options.getFov().setValue(30);
            zooming = true;
        } else if (!wantsZoom && zooming) {
            client.options.getFov().setValue((int) previousFov);
            zooming = false;
        }
        if (client.player != null && sprintEnabled && client.options.forwardKey.isPressed()) client.player.setSprinting(true);
        if (client.getWindow() != null) {
            boolean leftDown = GLFW.glfwGetMouseButton(client.getWindow().getHandle(), GLFW.GLFW_MOUSE_BUTTON_1) == GLFW.GLFW_PRESS;
            boolean rightDown = GLFW.glfwGetMouseButton(client.getWindow().getHandle(), GLFW.GLFW_MOUSE_BUTTON_2) == GLFW.GLFW_PRESS;
            long now = System.currentTimeMillis();
            if (leftDown && !leftWasDown) leftClicks.addLast(now);
            if (rightDown && !rightWasDown) rightClicks.addLast(now);
            leftWasDown = leftDown;
            rightWasDown = rightDown;
            trimClicks(leftClicks, now);
            trimClicks(rightClicks, now);
        }
    }

    private static void renderHud(MinecraftClient client, net.minecraft.client.gui.DrawContext context) {
        if (!hudEnabled || client.player == null || client.options.hudHidden) return;
        int x = 8, y = 8, line = 11;
        context.fill(4, 4, 190, coordinatesEnabled ? 104 : 71, 0x88090D18);
        context.drawTextWithShadow(client.textRenderer, Text.literal("TURTZ CLIENT").formatted(Formatting.AQUA, Formatting.BOLD), x, y, 0xFFFFFF);
        y += line;
        context.drawTextWithShadow(client.textRenderer, "FPS: " + client.getCurrentFps(), x, y, 0xFFFFFF);
        y += line;
        context.drawTextWithShadow(client.textRenderer, "Time: " + LocalTime.now().format(CLOCK), x, y, 0xFFFFFF);
        y += line;
        context.drawTextWithShadow(client.textRenderer, "HP: " + String.format("%.1f", client.player.getHealth()) + " | Food: " + client.player.getHungerManager().getFoodLevel(), x, y, 0xFFFFC56E);
        y += line;
        context.drawTextWithShadow(client.textRenderer, "CPS: " + leftClicks.size() + " | " + rightClicks.size(), x, y, 0xFF9FE7D2);
        y += line;
        if (coordinatesEnabled) {
            context.drawTextWithShadow(client.textRenderer, String.format("XYZ: %.1f / %.1f / %.1f", client.player.getX(), client.player.getY(), client.player.getZ()), x, y, 0xFFFFFF);
            y += line;
            context.drawTextWithShadow(client.textRenderer, "Facing: " + direction(client.player.getYaw()), x, y, 0xFFFFFF);
        }
        if (keystrokesEnabled) {
            int baseX = 8, baseY = context.getScaledWindowHeight() - 48;
            context.fill(baseX - 3, baseY - 3, baseX + 82, baseY + 49, 0x99090D18);
            key(context, client, "W", client.options.forwardKey, baseX + 25, baseY);
            key(context, client, "A", client.options.leftKey, baseX + 5, baseY + 20);
            key(context, client, "S", client.options.backKey, baseX + 25, baseY + 20);
            key(context, client, "D", client.options.rightKey, baseX + 45, baseY + 20);
            key(context, client, "JUMP", client.options.jumpKey, baseX + 5, baseY + 35);
            context.drawTextWithShadow(client.textRenderer, sprintEnabled ? "SPRINT ON" : "SPRINT OFF", baseX + 45, baseY + 35, sprintEnabled ? 0x55FF88 : 0xAAAAAA);
        }
    }

    private static void key(net.minecraft.client.gui.DrawContext context, MinecraftClient client, String label, KeyBinding binding, int x, int y) {
        int color = binding.isPressed() ? 0xFF55DDAA : 0xFFEEEEEE;
        context.fill(x - 2, y - 2, x + (label.length() > 1 ? 32 : 16), y + 12, binding.isPressed() ? 0xAA174D42 : 0xAA252B38);
        context.drawTextWithShadow(client.textRenderer, label, x, y, color);
    }

    private static void trimClicks(Deque<Long> clicks, long now) {
        while (!clicks.isEmpty() && now - clicks.peekFirst() > 1000) clicks.removeFirst();
    }

    private static String direction(float yaw) {
        int index = MathHelper.floor(yaw / 45.0F + 0.5F) & 7;
        return switch (index) {
            case 0 -> "South"; case 1 -> "South-West"; case 2 -> "West"; case 3 -> "North-West";
            case 4 -> "North"; case 5 -> "North-East"; case 6 -> "East"; default -> "South-East";
        };
    }
}
