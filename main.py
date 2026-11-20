import math
import random
import sys
from pathlib import Path

from PySide6.QtCore import QPoint, QSettings, Qt, QTimer
from PySide6.QtGui import QAction, QActionGroup, QPainter, QPixmap, QRegion, QTransform
from PySide6.QtWidgets import QApplication, QLabel, QMenu


def asset_path(filename: str) -> Path:
    return Path(__file__).resolve().parent / "assets" / filename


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


class DesktopPet(QLabel):
    PET_WIDTH = 280
    PET_HEIGHT = 245
    ORB_SIZE = 96
    EXPRESSIONS = {
        "neutral": "默认",
        "happy": "开心",
        "angry": "生气",
        "sleepy": "困倦",
    }
    HAIRSTYLES = {"short": "原发型", "ponytail": "单侧小马尾"}

    def __init__(self):
        super().__init__()
        self.settings = QSettings("CyberPet", "DesktopPet")
        self.settings.remove("headphones")
        self.drag_offset = QPoint()
        self.press_position = QPoint()
        self.mouse_pressed = False
        self.dragging = False
        self.suppress_release_interaction = False
        self.orb_mode = False
        self.character_left = 0
        self.character_right = self.PET_WIDTH
        self.character_top = 0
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
        self.frame = 0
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

        self.setFixedSize(self.PET_WIDTH, self.PET_HEIGHT)
        self.setWindowTitle("电脑桌宠")
        self.setWindowFlags(
            Qt.WindowType.FramelessWindowHint
            | Qt.WindowType.WindowStaysOnTopHint
            | Qt.WindowType.Tool
        )
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        self.setToolTip("左键单击互动 · 拖动移动 · 右键切换发型和表情")

        saved_position = self.settings.value("position")
        if isinstance(saved_position, QPoint):
            self.move(saved_position)
        else:
            screen = QApplication.primaryScreen().availableGeometry()
            self.move(screen.right() - self.width() - 30, screen.bottom() - self.height())

        self.animation_timer = QTimer(self)
        self.animation_timer.timeout.connect(self.animate)
        self.animation_timer.start(80)
        self.walk_timer = QTimer(self)
        self.walk_timer.timeout.connect(self.walk_step)
        self.walk_timer.start(35)
        self.thought_timer = QTimer(self)
        self.thought_timer.timeout.connect(self.random_thought)
        self.thought_timer.start(20000)

    def animate(self):
        self.frame += 1
        self.update()

    @staticmethod
    def crop_transparent(sprite: QPixmap) -> QPixmap:
        if sprite.isNull():
            return sprite
        bounds = QRegion(sprite.mask()).boundingRect()
        return sprite.copy(bounds) if bounds.isValid() else sprite

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        painter.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
        if self.orb_mode:
            rendered = self.orb_sprite.scaled(
                self.width() - 6,
                self.height() - 6,
                Qt.AspectRatioMode.KeepAspectRatio,
                Qt.TransformationMode.SmoothTransformation,
            )
            x = (self.width() - rendered.width()) / 2
            y = (self.height() - rendered.height()) / 2
            painter.drawPixmap(QPoint(int(x), int(y)), rendered)
            self.character_left = int(x)
            self.character_right = int(x + rendered.width())
            self.character_top = int(y)
            return

        walking = self.walk_enabled and not self.dragging
        bounce = 0 if walking else math.sin(self.frame * 0.35) * 2.5
        if walking:
            sprite = self.walk_sprites[self.hairstyle][(self.frame // 2) % 4]
            if self.direction < 0:
                sprite = sprite.transformed(QTransform.fromScale(-1, 1))
        else:
            sprite = self.sprites[(self.hairstyle, self.expression)]

        # 固定可见角色高度并保持原始宽高比；发型变宽时不会把人物横向压缩。
        rendered = sprite.scaledToHeight(
            self.height() - 12,
            Qt.TransformationMode.SmoothTransformation,
        )
        x = (self.width() - rendered.width()) / 2
        y = self.height() - rendered.height() - 3 + bounce
        painter.drawPixmap(QPoint(int(x), int(y)), rendered)
        self.character_left = int(x)
        self.character_right = int(x + rendered.width())
        self.character_top = int(y)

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
        center_x = self.x() + self.width() // 2
        bottom_y = self.y() + self.height()
        self.orb_mode = not self.orb_mode
        if self.orb_mode:
            self.setFixedSize(self.ORB_SIZE, self.ORB_SIZE)
        else:
            self.setFixedSize(self.PET_WIDTH, self.PET_HEIGHT)
        self.move(center_x - self.width() // 2, bottom_y - self.height())
        self.keep_on_screen()
        self.save_position()
        self.update()

    def interact(self):
        expression, message = random.choice(CLICK_MESSAGES)
        self.set_expression(expression)
        self.show_message(message, CLICK_MESSAGE_DURATION)

    def contextMenuEvent(self, event):
        menu = QMenu(self)
        greet = menu.addAction("打个招呼")
        hairstyle_menu = menu.addMenu("发型")
        hairstyle_group = QActionGroup(hairstyle_menu)
        hairstyle_group.setExclusive(True)
        hairstyle_actions = {}
        for name, label in self.HAIRSTYLES.items():
            action = QAction(label, hairstyle_menu, checkable=True)
            action.setChecked(name == self.hairstyle)
            hairstyle_group.addAction(action)
            hairstyle_menu.addAction(action)
            hairstyle_actions[action] = name

        expression_menu = menu.addMenu("表情")
        expression_group = QActionGroup(expression_menu)
        expression_group.setExclusive(True)
        expression_actions = {}
        for name, label in self.EXPRESSIONS.items():
            action = QAction(label, expression_menu, checkable=True)
            action.setChecked(name == self.expression)
            expression_group.addAction(action)
            expression_menu.addAction(action)
            expression_actions[action] = name

        walk = QAction("随机散步", menu, checkable=True)
        walk.setChecked(self.walk_enabled)
        menu.addAction(walk)
        menu.addSeparator()
        reset = menu.addAction("回到右下角")
        quit_action = menu.addAction("退出")

        chosen = menu.exec(event.globalPos())
        if chosen == greet:
            self.set_expression("happy")
            self.show_message(MENU_GREETING)
        elif chosen in hairstyle_actions:
            self.set_hairstyle(hairstyle_actions[chosen])
        elif chosen in expression_actions:
            self.set_expression(expression_actions[chosen])
        elif chosen == walk:
            self.walk_enabled = walk.isChecked()
        elif chosen == reset:
            screen = self.screen().availableGeometry()
            self.move(screen.right() - self.width() - 30, screen.bottom() - self.height())
            self.save_position()
        elif chosen == quit_action:
            QApplication.quit()

    def walk_step(self):
        if not self.walk_enabled or self.dragging or self.orb_mode:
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
        QTimer.singleShot(duration, lambda: self.setToolTip("左键单击互动 · 拖动移动 · 右键切换发型和表情"))

    def position_message_bubble(self):
        if not self.message_bubble.text():
            return
        screen = self.screen().availableGeometry()
        bubble_width = self.message_bubble.width()
        gap = -12
        right_x = self.x() + self.character_right + gap
        left_x = self.x() + self.character_left - bubble_width - gap
        bubble_x = right_x if right_x + bubble_width <= screen.right() else left_x
        bubble_x = max(screen.left() + 4, min(bubble_x, screen.right() - bubble_width - 4))
        bubble_y = max(
            screen.top() + 4,
            min(self.y() + self.character_top + 24, screen.bottom() - self.message_bubble.height() - 4),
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
