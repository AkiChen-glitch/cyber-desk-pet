import math
import random
import sys
from pathlib import Path
from time import monotonic

from PySide6.QtCore import (
    QEasingCurve, QParallelAnimationGroup, QPoint, QRect, QSequentialAnimationGroup,
    QPropertyAnimation, QSettings, QSize, Qt, QTimer,
)
from PySide6.QtGui import QPainter, QPixmap, QRegion, QTransform
from PySide6.QtUiTools import QUiLoader
from PySide6.QtWidgets import (
    QApplication, QDialog, QGraphicsOpacityEffect, QLabel, QPushButton,
    QSlider, QVBoxLayout, QWidget,
)


def asset_path(filename: str) -> Path:
    return Path(__file__).resolve().parent / "assets" / filename


def load_ui(filename, parent):
    loader = QUiLoader()
    path = asset_path(f"ui/{filename}")
    try:
        return loader.load(str(path), parent)
    except RuntimeError as error:
        raise RuntimeError(f"无法加载界面 {path}: {loader.errorString()}") from error


# ===== 在这里编辑桌宠文字 =====
STARTUP_GREETING = "这里是Aki酱,今天辛苦了！"
MENU_GREETING = "嗨！我是你的桌宠Aki酱～"

# 单击人物时随机出现：("表情", "文字")
CLICK_MESSAGES = [
    ("happy", "你好呀！今天有什么高兴的事情吗？"),
    ("happy", "今天也要加油！辛苦辛苦！摸摸摸！"),
    ("angry", "别一直戳我嘛！再戳我把你变成奶龙"),
    ("sleepy", "该休息一下眼睛啦……休息好记得把眼镜戴好哦"),
]

# 静置一段时间后随机出现：("表情", "文字")
CLICK_MESSAGE_DURATION = 8000
IDLE_MESSAGE_DURATION = 18000

IDLE_MESSAGES = [
    ("neutral", "喝口水吧～"),
    ("angry", "坐太久了吧？"),
    ("happy", "我一直都在陪你哦。"),
    ("sleepy", "我晕碳了……"),
]


class PetMenu(QWidget):
    def __init__(self, pet):
        super().__init__(pet, Qt.WindowType.Popup | Qt.WindowType.FramelessWindowHint
                         | Qt.WindowType.WindowStaysOnTopHint)
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        self.animation = QParallelAnimationGroup(self)
        design = load_ui("pet_menu.ui", self)
        self.setStyleSheet(design.styleSheet())
        self.design_buttons = {}
        for button in design.findChildren(QPushButton):
            direction = button.geometry().center() - design.rect().center()
            self.design_buttons[button.objectName()] = (button, math.atan2(direction.y(), direction.x()))
            button.setParent(self)
        design.deleteLater()
        self.buttons = []

    @staticmethod
    def positions(character, screen, directions, radius):
        usable = screen.adjusted(radius + 4, radius + 4, -radius - 4, -radius - 4)
        center = character.center()
        spacing = radius * 2 + 8
        candidates = []
        # Follow the character's outline, adding room when a screen edge cuts off an arc.
        for gap in range(12, 253, 16):
            half_width = character.width() / 2 + radius + gap
            half_height = character.height() / 2 + radius + gap

            def position(dx, dy):
                point = center + QPoint(round(dx), round(dy))
                outside_x = max(character.left() - point.x(), point.x() - character.right(), 0)
                outside_y = max(character.top() - point.y(), point.y() - character.bottom(), 0)
                if usable.contains(point) and math.hypot(outside_x, outside_y) >= radius + 8:
                    return point
                return None

            preferred = []
            for angle in directions:
                dx, dy = math.cos(angle), math.sin(angle)
                distance = 1 / max(abs(dx) / half_width, abs(dy) / half_height)
                preferred.append(position(dx * distance, dy * distance))
            if all(point is not None for point in preferred) and all(
                math.hypot(first.x() - second.x(), first.y() - second.y()) >= spacing
                for i, first in enumerate(preferred) for second in preferred[:i]
            ):
                return preferred

            for i in range(72):
                angle = math.tau * i / 72 - math.pi / 2
                point = position(math.cos(angle) * half_width, math.sin(angle) * half_height)
                if point is not None:
                    candidates.append((point, i))

            selected = []
            remaining = candidates.copy()
            while remaining and len(selected) < len(directions):
                if not selected:
                    closest = min(remaining, key=lambda item: (item[0] - center).manhattanLength())
                else:
                    def separation(item):
                        return min(
                            (item[0].x() - point.x()) ** 2 + (item[0].y() - point.y()) ** 2
                            for point, _ in selected
                        )
                    closest = max(remaining, key=separation)
                    if separation(closest) < spacing ** 2:
                        break
                selected.append(closest)
                remaining.remove(closest)
            if len(selected) == len(directions):
                return [point for point, _ in sorted(selected, key=lambda item: item[1])]

        # Tiny work areas can run out of space around the sprite. Keep every option reachable.
        columns = max(1, screen.width() // spacing)
        return [
            screen.topLeft() + QPoint(radius + 4 + (i % columns) * spacing,
                                      radius + 4 + (i // columns) * spacing)
            for i in range(len(directions))
        ]

    def open_at(self, character, screen, options):
        self.animation.stop()
        self.animation.clear()
        for button in self.buttons:
            button.hide()
            button.clicked.disconnect()
        self.buttons.clear()
        designs = [self.design_buttons[name] for name, _, _ in options]
        radius = max(math.ceil(max(button.width(), button.height()) / 2) for button, _ in designs)
        centers = self.positions(character, screen, [angle for _, angle in designs], radius)
        origin = character.center()
        bounds = QRect(origin, QSize(1, 1))
        for center in centers:
            bounds = bounds.united(QRect(center, QSize(1, 1)))
        self.setGeometry(bounds.adjusted(-radius, -radius, radius, radius).intersected(screen))
        for index, ((_, callback, active), (button, _), center) in enumerate(zip(options, designs, centers)):
            offset = self.geometry().topLeft() + QPoint(button.width() // 2, button.height() // 2)
            button.setProperty("selected", active)
            button.style().unpolish(button)
            button.style().polish(button)
            button.clicked.connect(callback)
            button.move(origin - offset)
            fade = QGraphicsOpacityEffect(button)
            fade.setOpacity(0)
            button.setGraphicsEffect(fade)
            button.show()
            self.buttons.append(button)

            motion = QParallelAnimationGroup()
            for target, property_name, start, end in (
                (button, b"pos", origin - offset, center - offset),
                (fade, b"opacity", 0.0, 1.0),
            ):
                animation = QPropertyAnimation(target, property_name)
                animation.setDuration(210)
                animation.setStartValue(start)
                animation.setEndValue(end)
                animation.setEasingCurve(QEasingCurve.Type.OutCubic)
                motion.addAnimation(animation)
            sequence = QSequentialAnimationGroup()
            sequence.addPause(index * 24)
            sequence.addAnimation(motion)
            self.animation.addAnimation(sequence)

        self.show()
        self.raise_()
        self.setFocus()
        self.animation.start()

    def mousePressEvent(self, event):
        self.hide()
        event.accept()

    def keyPressEvent(self, event):
        if event.key() == Qt.Key.Key_Escape:
            self.hide()
            event.accept()
        else:
            super().keyPressEvent(event)


class PetSettings(QDialog):
    def __init__(self, pet):
        super().__init__(pet, Qt.WindowType.Tool | Qt.WindowType.WindowStaysOnTopHint)
        design = load_ui("pet_settings.ui", self)
        design.setAttribute(Qt.WidgetAttribute.WA_StyledBackground)
        self.setWindowTitle(design.windowTitle())
        layout = QVBoxLayout(self)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.addWidget(design)
        self.size_slider = design.findChild(QSlider, "sizeSlider")
        self.opacity_slider = design.findChild(QSlider, "opacitySlider")
        for slider, value, limits, current, change in (
            (self.size_slider, design.findChild(QLabel, "sizeValue"),
             pet.SIZE_RANGE, pet.size_percent, pet.set_size_percent),
            (self.opacity_slider, design.findChild(QLabel, "opacityValue"),
             pet.OPACITY_RANGE, pet.opacity_percent, pet.set_opacity_percent),
        ):
            slider.setRange(*limits)
            slider.setValue(current)
            value.setText(f"{current}%")
            slider.valueChanged.connect(change)
            slider.valueChanged.connect(lambda percent, display=value: display.setText(f"{percent}%"))
        design.findChild(QPushButton, "resetButton").clicked.connect(self.reset)

    def reset(self):
        self.size_slider.setValue(100)
        self.opacity_slider.setValue(100)


class DesktopPet(QLabel):
    PET_WIDTH = 280
    PET_HEIGHT = 245
    ORB_SIZE = 96
    SIZE_RANGE = (50, 160)
    OPACITY_RANGE = (25, 100)
    TOOLTIP = "左键互动 · 拖动移动 · 双击切换形态 · 右键打开菜单"
    EXPRESSIONS = ("neutral", "happy", "angry", "sleepy")
    HAIRSTYLES = ("short", "ponytail")

    def __init__(self):
        super().__init__()
        self.settings = QSettings("CyberPet", "DesktopPet")
        self.settings.remove("headphones")
        self.size_percent = self.saved_percent("size_percent", self.SIZE_RANGE)
        self.opacity_percent = self.saved_percent("opacity_percent", self.OPACITY_RANGE)
        self.radial_menu = None
        self.appearance_dialog = None
        self.animation_started = monotonic()
        self.reaction_started = None
        self.drag_offset = QPoint()
        self.press_position = QPoint()
        self.mouse_pressed = False
        self.dragging = False
        self.suppress_release_interaction = False
        self.orb_mode = False
        self.character_bounds = QRect()
        self.message_bubble = QLabel()
        self.message_bubble.setWindowFlags(
            Qt.WindowType.Tool
            | Qt.WindowType.FramelessWindowHint
            | Qt.WindowType.WindowStaysOnTopHint
            | Qt.WindowType.WindowDoesNotAcceptFocus
        )
        self.message_bubble.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating)
        self.message_bubble.setStyleSheet("""
            QLabel {
                color: #111111;
                background-color: #ffffff;
                border: 1px solid #777777;
                border-radius: 5px;
                padding: 4px 7px;
                font-size: 12px;
                font-weight: 700;
            }
        """)
        self.message_bubble.hide()
        self.message_timer = QTimer(self)
        self.message_timer.setSingleShot(True)
        self.message_timer.timeout.connect(self.message_bubble.hide)
        self.direction = 1
        self.walk_enabled = False
        self.expression = self.settings.value("expression", "neutral", type=str)
        if self.expression not in self.EXPRESSIONS:
            self.expression = "neutral"
        self.hairstyle = self.settings.value("hairstyle", "short", type=str)
        if self.hairstyle not in self.HAIRSTYLES:
            self.hairstyle = "short"

        self.sprites = {
            (hairstyle, expression): self.crop_transparent(QPixmap(
                str(asset_path(
                    f"pet_{expression}.png"
                    if hairstyle == "short"
                    else f"pet_ponytail_{expression}.png"
                ))
            ))
            for hairstyle in self.HAIRSTYLES
            for expression in self.EXPRESSIONS
        }
        missing = [f"{style}/{expression}" for (style, expression), sprite in self.sprites.items() if sprite.isNull()]
        if missing:
            raise FileNotFoundError(f"缺少桌宠素材：{', '.join(missing)}")
        self.walk_sprites = {
            hairstyle: [
                self.crop_transparent(QPixmap(str(asset_path(f"walk_{hairstyle}_{frame}.png"))))
                for frame in range(4)
            ]
            for hairstyle in self.HAIRSTYLES
        }
        missing_walk = [
            f"{hairstyle}/{frame}"
            for hairstyle, frames in self.walk_sprites.items()
            for frame, sprite in enumerate(frames)
            if sprite.isNull()
        ]
        if missing_walk:
            raise FileNotFoundError(f"缺少走路素材：{', '.join(missing_walk)}")
        self.orb_sprite = self.crop_transparent(QPixmap(str(asset_path("pet_orb.png"))))
        if self.orb_sprite.isNull():
            raise FileNotFoundError("缺少小球形态素材：pet_orb.png")

        self.setFixedSize(self.scaled_size())
        self.setWindowTitle("电脑桌宠")
        self.setWindowFlags(
            Qt.WindowType.FramelessWindowHint
            | Qt.WindowType.WindowStaysOnTopHint
            | Qt.WindowType.Tool
        )
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        self.setToolTip(self.TOOLTIP)

        saved_position = self.settings.value("position")
        if isinstance(saved_position, QPoint):
            self.move(saved_position)
        else:
            screen = QApplication.primaryScreen().availableGeometry()
            self.move(screen.right() - self.width() - 30, screen.bottom() - self.height())
        self.keep_on_screen()

        self.animation_timer = QTimer(self)
        self.animation_timer.timeout.connect(self.update)
        self.animation_timer.start(33)
        self.walk_timer = QTimer(self)
        self.walk_timer.timeout.connect(self.walk_step)
        self.walk_timer.start(35)
        self.thought_timer = QTimer(self)
        self.thought_timer.timeout.connect(self.random_thought)
        self.thought_timer.start(20000)

    def saved_percent(self, key, limits):
        try:
            value = int(self.settings.value(key, 100))
        except (TypeError, ValueError):
            value = 100
        return max(limits[0], min(value, limits[1]))

    def scaled_size(self):
        width, height = ((self.ORB_SIZE, self.ORB_SIZE) if self.orb_mode
                         else (self.PET_WIDTH, self.PET_HEIGHT))
        return QSize(round(width * self.size_percent / 100),
                     round(height * self.size_percent / 100))

    def resize_pet(self):
        center_x = self.x() + self.width() // 2
        bottom_y = self.y() + self.height()
        self.setFixedSize(self.scaled_size())
        self.move(center_x - self.width() // 2, bottom_y - self.height())
        self.keep_on_screen()
        self.save_position()
        self.update()

    def set_size_percent(self, percent):
        self.size_percent = percent
        self.settings.setValue("size_percent", percent)
        self.resize_pet()

    def set_opacity_percent(self, percent):
        self.opacity_percent = percent
        self.settings.setValue("opacity_percent", percent)
        self.update()

    @staticmethod
    def crop_transparent(sprite: QPixmap) -> QPixmap:
        if sprite.isNull():
            return sprite
        bounds = QRegion(sprite.mask()).boundingRect()
        return sprite.copy(bounds) if bounds.isValid() else sprite

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
        painter.setOpacity(self.opacity_percent / 100)
        elapsed = monotonic() - self.animation_started
        scale = self.size_percent / 100
        if self.orb_mode:
            sprite = self.orb_sprite
            pulse = 1 - 0.035 * (1 + math.sin(elapsed * 2.5))
            size = sprite.size().scaled(
                round(self.width() * pulse - 6 * scale),
                round(self.height() * pulse - 6 * scale),
                Qt.AspectRatioMode.KeepAspectRatio,
            )
            y = (self.height() - size.height()) // 2
        else:
            walking = self.is_walking()
            if walking:
                sprite = self.walk_sprites[self.hairstyle][int(elapsed / 0.16) % 4]
                if self.direction < 0:
                    sprite = sprite.transformed(QTransform.fromScale(-1, 1))
            else:
                sprite = self.sprites[(self.hairstyle, self.expression)]
            breathing = 0 if walking else math.sin(elapsed * 2.5) * 2 * scale
            height = round(self.height() - 12 * scale + breathing)
            size = QSize(round(sprite.width() * height / sprite.height()), height)
            y = self.height() - size.height() - round(3 * scale)

        if self.reaction_started is not None:
            progress = (monotonic() - self.reaction_started) / 0.32
            if progress < 1:
                y -= round(math.sin(math.pi * progress) * 9 * scale)
            else:
                self.reaction_started = None
        x = (self.width() - size.width()) // 2
        target = QRect(QPoint(x, max(0, y)), size)
        painter.drawPixmap(target, sprite)
        bounds_changed = target != self.character_bounds
        self.character_bounds = target
        if bounds_changed and self.message_bubble.isVisible():
            self.position_message_bubble()

    def set_expression(self, expression: str):
        if expression in self.EXPRESSIONS:
            self.expression = expression
            self.settings.setValue("expression", expression)
            self.update()

    def set_hairstyle(self, hairstyle: str):
        if hairstyle in self.HAIRSTYLES:
            self.hairstyle = hairstyle
            self.settings.setValue("hairstyle", hairstyle)
            self.update()

    def mousePressEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton:
            self.mouse_pressed = True
            self.dragging = False
            self.press_position = event.globalPosition().toPoint()
            self.drag_offset = event.globalPosition().toPoint() - self.frameGeometry().topLeft()
            event.accept()

    def mouseMoveEvent(self, event):
        if self.mouse_pressed and event.buttons() & Qt.MouseButton.LeftButton:
            distance = (event.globalPosition().toPoint() - self.press_position).manhattanLength()
            if distance >= QApplication.startDragDistance():
                self.dragging = True
        if self.dragging:
            self.move(event.globalPosition().toPoint() - self.drag_offset)
            event.accept()

    def mouseReleaseEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton:
            was_dragging = self.dragging
            self.mouse_pressed = False
            self.dragging = False
            if self.suppress_release_interaction:
                self.suppress_release_interaction = False
            elif was_dragging:
                self.keep_on_screen()
                self.save_position()
            else:
                self.interact()
            event.accept()

    def mouseDoubleClickEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton:
            self.suppress_release_interaction = True
            self.mouse_pressed = False
            self.dragging = False
            self.toggle_orb_mode()
            event.accept()

    def toggle_orb_mode(self):
        self.orb_mode = not self.orb_mode
        self.resize_pet()

    def interact(self):
        self.reaction_started = monotonic()
        expression, message = random.choice(CLICK_MESSAGES)
        self.set_expression(expression)
        self.show_message(message, CLICK_MESSAGE_DURATION)

    def contextMenuEvent(self, event):
        self.show_menu()
        event.accept()

    def show_menu(self, section=None):
        if self.radial_menu is None:
            self.radial_menu = PetMenu(self)

        def action(callback, *args):
            def run():
                self.radial_menu.hide()
                callback(*args)
            return run

        if section == "hairstyle":
            options = [
                (f"{key}Button", action(self.set_hairstyle, key), key == self.hairstyle)
                for key in self.HAIRSTYLES
            ]
            options.append(("hairstyleBackButton", lambda: self.show_menu(), False))
        elif section == "expression":
            options = [
                (f"{key}Button", action(self.set_expression, key), key == self.expression)
                for key in self.EXPRESSIONS
            ]
            options.append(("expressionBackButton", lambda: self.show_menu(), False))
        else:
            options = [
                ("greetButton", action(self.greet), False),
                ("hairstyleButton", lambda: self.show_menu("hairstyle"), False),
                ("expressionButton", lambda: self.show_menu("expression"), False),
                ("walkButton", action(self.toggle_walk), self.walk_enabled),
                ("settingsButton", action(self.show_appearance_settings), False),
                ("resetPositionButton", action(self.reset_position), False),
                ("quitButton", action(self.close), False),
            ]

        bounds = self.character_bounds.intersected(self.rect())
        character = bounds.translated(self.pos()) if bounds.isValid() else self.geometry()
        self.radial_menu.open_at(character, self.screen().availableGeometry(), options)

    def greet(self):
        self.reaction_started = monotonic()
        self.set_expression("happy")
        self.show_message(MENU_GREETING)

    def toggle_walk(self):
        self.walk_enabled = not self.walk_enabled
        self.update()

    def reset_position(self):
        screen = self.screen().availableGeometry()
        self.move(screen.right() - self.width() - 30, screen.bottom() - self.height())
        self.keep_on_screen()
        self.save_position()

    def show_appearance_settings(self):
        if self.appearance_dialog is None:
            self.appearance_dialog = PetSettings(self)
        dialog = self.appearance_dialog
        dialog.adjustSize()
        screen = self.screen().availableGeometry()
        x = self.x() - dialog.width() - 12
        if x < screen.left():
            x = self.x() + self.width() + 12
        dialog.move(
            max(screen.left(), min(x, screen.right() - dialog.width() - 8)),
            max(screen.top() + 24, min(self.y(), screen.bottom() - dialog.height() - 8)),
        )
        dialog.show()
        dialog.raise_()
        dialog.activateWindow()

    def is_walking(self):
        return (
            self.walk_enabled and not self.dragging and not self.mouse_pressed and not self.orb_mode
            and not (self.radial_menu and self.radial_menu.isVisible())
            and not (self.appearance_dialog and self.appearance_dialog.isVisible())
        )

    def walk_step(self):
        if not self.is_walking():
            return
        screen = self.screen().availableGeometry()
        next_x = self.x() + self.direction
        if next_x <= screen.left() or next_x + self.width() >= screen.right():
            self.direction *= -1
            next_x = self.x() + self.direction
        self.move(next_x, self.y())

    def random_thought(self):
        if self.walk_enabled or self.dragging or self.mouse_pressed:
            return
        expression, text = random.choice(IDLE_MESSAGES)
        self.set_expression(expression)
        self.show_message(text, IDLE_MESSAGE_DURATION)

    def show_message(self, text, duration=CLICK_MESSAGE_DURATION):
        self.message_bubble.setText(text)
        self.message_bubble.adjustSize()
        self.position_message_bubble()
        self.message_bubble.show()
        self.message_bubble.raise_()
        self.message_timer.start(duration)
        self.setToolTip(text)
        QTimer.singleShot(duration, self, lambda: self.setToolTip(self.TOOLTIP))

    def position_message_bubble(self):
        if not self.message_bubble.text():
            return
        screen = self.screen().availableGeometry()
        bubble_width = self.message_bubble.width()
        gap = -12
        right_x = self.x() + self.character_bounds.right() + 1 + gap
        left_x = self.x() + self.character_bounds.left() - bubble_width - gap
        bubble_x = right_x if right_x + bubble_width <= screen.right() else left_x
        bubble_x = max(screen.left() + 4, min(bubble_x, screen.right() - bubble_width - 4))
        bubble_y = max(
            screen.top() + 4,
            min(self.y() + self.character_bounds.top() + 24, screen.bottom() - self.message_bubble.height() - 4),
        )
        self.message_bubble.move(bubble_x, bubble_y)

    def moveEvent(self, event):
        super().moveEvent(event)
        if self.message_bubble.isVisible():
            self.position_message_bubble()

    def keep_on_screen(self):
        screen = self.screen().availableGeometry()
        x = max(screen.left(), min(self.x(), screen.right() - self.width() + 1))
        y = max(screen.top(), min(self.y(), screen.bottom() - self.height() + 1))
        self.move(x, y)

    def save_position(self):
        self.settings.setValue("position", self.pos())

    def closeEvent(self, event):
        if self.radial_menu:
            self.radial_menu.close()
        if self.appearance_dialog:
            self.appearance_dialog.close()
        self.message_bubble.close()
        self.save_position()
        super().closeEvent(event)


def main():
    app = QApplication(sys.argv)
    app.setQuitOnLastWindowClosed(True)
    pet = DesktopPet()
    pet.show()
    QTimer.singleShot(500, lambda: pet.show_message(STARTUP_GREETING))
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
