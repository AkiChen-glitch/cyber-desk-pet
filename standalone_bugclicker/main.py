import winsound
import json
import math
import random
import sys
import time
from pathlib import Path

from PySide6.QtCore import QPoint, QRectF, QSettings, Qt, QTimer
from PySide6.QtGui import QActionGroup, QAction, QColor, QFont, QIcon, QPainter, QPixmap
from PySide6.QtNetwork import QLocalServer, QLocalSocket
from PySide6.QtWidgets import QApplication, QMenu, QSystemTrayIcon, QWidget


ASSETS = Path(__file__).resolve().parent / 'assets'
CONFIG = json.loads((ASSETS / 'character.json').read_text(encoding='utf-8'))


class Pet(QWidget):
    def __init__(self):
        super().__init__()
        self.setWindowTitle('Cyber Aki 独立桌宠')
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        self.settings = QSettings('CyberAkiStandalone', 'Pet')
        self.sound = self.settings.value("clickSound", "down_soft")
        self.size = int(self.settings.value('size', 190))
        self.flip = self.settings.value('flip', False, type=bool)
        self.top = self.settings.value('top', True, type=bool)
        self.through = self.settings.value('through', False, type=bool)
        self.react = self.settings.value('react', True, type=bool)
        self.images = {k: QPixmap(str(ASSETS / CONFIG[k])) for k in
                       ['body', 'body2', 'head1', 'head2', 'head3', 'head4']}
        if any(p.isNull() for p in self.images.values()):
            raise RuntimeError('角色图片加载失败')
        self.started = time.monotonic()
        self.pressed_until = self.blink_until = self.bubble_until = 0
        self.next_blink = self.started + 3
        self.message = ''
        self.drag_start = None
        self.dragged = False
        self.setMouseTracking(True)
        self.hit_layers = []
        self.masks = {key: image.toImage() for key, image in self.images.items()}
        self.stroke_point = None
        self.stroke_distance = self.happy_until = self.last_heart = 0
        self.hearts = []
        self.apply_flags()
        self.resize_pet(self.size)
        self.restore_position()
        self.tray = QSystemTrayIcon(self.make_icon(), self)
        self.tray.setToolTip('Cyber Aki 独立桌宠 · 右键打开菜单')
        self.menu = self.make_menu()
        self.tray.setContextMenu(self.menu)
        self.tray.activated.connect(self.tray_clicked)
        self.tray.show()
        self.timer = QTimer(self)
        self.timer.timeout.connect(self.tick)
        self.timer.start(33)

    def make_icon(self):
        image = QPixmap(256, 256)
        image.fill(Qt.GlobalColor.transparent)
        painter = QPainter(image)
        painter.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
        self.draw_image(painter, self.images['body'], QRectF(0, 0, 256, 256))
        self.draw_image(painter, self.images['head1'], QRectF(0, 0, 256, 256))
        painter.end()
        return QIcon(image)

    def apply_flags(self):
        pos = self.pos()
        flags = Qt.WindowType.FramelessWindowHint | Qt.WindowType.Tool
        if self.top:
            flags |= Qt.WindowType.WindowStaysOnTopHint
        if self.through:
            flags |= Qt.WindowType.WindowTransparentForInput
        self.setWindowFlags(flags)
        self.move(pos)

    def make_menu(self):
        menu = QMenu()
        title = menu.addAction('Cyber Aki · 独立桌宠')
        title.setEnabled(False)
        menu.addSeparator()
        sounds = menu.addMenu('点击音效')
        group = QActionGroup(sounds)
        options = [('none', '静音'), ('down_click', '清脆咔哒'), ('down_tock', '轻叩'),
                   ('down_pop', '气泡'), ('down_beep', '电子哔声'), ('down_wood', '木鱼'),
                   ('down_type', '打字机'), ('down_bell', '小铃铛'), ('down_blip', '游戏音'),
                   ('down_soft', '柔和低音'), ('alert_chime', '门铃'), ('alert_bell', '双响钟'),
                   ('alert_marimba', '马林巴琴'), ('alert_soft', '柔和三音')]
        for key, label in options:
            action = sounds.addAction(label)
            action.setCheckable(True)
            group.addAction(action)
            action.setChecked(key == self.sound)
            action.triggered.connect(lambda checked, key=key: self.select_sound(key))
        sizes = menu.addMenu('角色大小')
        for n in [120, 160, 190, 240, 300, 380]:
            sizes.addAction(f'{n}px', lambda checked=False, n=n: self.resize_pet(n))
        for label, attr in [('左右翻转', 'flip'), ('始终置顶', 'top'),
                            ('鼠标穿透（用托盘菜单关闭）', 'through'),
                            ('点击人物时点头', 'react')]:
            action = QAction(label, menu)
            action.setCheckable(True)
            action.setChecked(getattr(self, attr))
            action.triggered.connect(lambda checked, a=attr: self.toggle(a, checked))
            menu.addAction(action)
        menu.addAction('把角色移回主屏幕', self.reset_position)
        menu.addSeparator()
        menu.addAction('退出', QApplication.instance().quit)
        return menu

    def toggle(self, attr, value):
        setattr(self, attr, value)
        self.settings.setValue(attr, value)
        if attr in ('top', 'through'):
            self.apply_flags()
            self.show()
        self.update()

    def resize_pet(self, size):
        self.size = size
        self.setFixedSize(max(270, size + 40), size + 95)
        self.settings.setValue('size', size)
        self.update()

    def restore_position(self):
        pos = self.settings.value('position')
        if isinstance(pos, QPoint) and any(s.availableGeometry().intersects(
                self.rect().translated(pos)) for s in QApplication.screens()):
            self.move(pos)
        else:
            self.reset_position()

    def reset_position(self):
        area = QApplication.primaryScreen().availableGeometry()
        self.move(area.right() - self.width() - 70, area.bottom() - self.height() - 20)
        self.settings.setValue('position', self.pos())
        self.show()

    def tray_clicked(self, reason):
        if reason == QSystemTrayIcon.ActivationReason.DoubleClick:
            self.reset_position()

    def select_sound(self, key):
        self.sound = key
        self.settings.setValue('clickSound', key)
        winsound.PlaySound(None, 0)
        self.click_sound()

    def click_sound(self, released=False):
        if self.sound == 'none':
            return
        key = self.sound
        if released:
            if not key.startswith('down_'):
                return
            key = 'up_' + key[5:]
        path = ASSETS / (key + '.wav')
        if not path.is_file():
            return
        winsound.PlaySound(str(path), winsound.SND_FILENAME | winsound.SND_ASYNC | winsound.SND_NODEFAULT)

    def tick(self):
        now = time.monotonic()
        if now >= self.next_blink:
            self.blink_until = now + .13
            self.next_blink = now + CONFIG['blinkMs'] / 1000 * random.uniform(.55, 1.45)
        self.hearts = [h for h in self.hearts if now - h[0] < 1.1]
        self.update()

    @staticmethod
    def draw_image(painter, image, box):
        scale = min(box.width() / image.width(), box.height() / image.height())
        w, h = image.width() * scale, image.height() * scale
        painter.drawPixmap(QRectF(box.x() + (box.width() - w) / 2,
                                 box.bottom() - h, w, h), image, QRectF(image.rect()))

    def paintEvent(self, event):
        now = time.monotonic()
        pressed = now < self.pressed_until
        blink = now < self.blink_until
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing)
        p.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
        x, y = (self.width() - self.size) / 2, self.height() - self.size - 12
        box = QRectF(x, y, self.size, self.size)
        p.save()
        if self.flip:
            p.translate(self.width(), 0)
            p.scale(-1, 1)
        body = 'body2' if pressed else 'body'
        self.hit_layers = [(body, p.worldTransform().inverted()[0], box)]
        self.draw_image(p, self.images[body], box)
        breath = self.size * CONFIG['breathAmp'] / 1000 * (
            1 - math.cos(math.tau * (now - self.started) / (CONFIG['breathMs'] / 1000))) / 2
        p.translate(0, -breath + (CONFIG['depth'] * self.size / 200 if pressed else 0))
        if pressed:
            anchor = QPoint(round(box.center().x()), round(y + self.size * .68))
            p.translate(anchor)
            p.scale(1 + CONFIG['squash'] / 100, 1 - CONFIG['squash'] / 100)
            p.translate(-anchor)
        head = 'head1'
        if pressed:
            head = 'head2'
        elif now < self.happy_until:
            head = 'head4'
        elif blink:
            head = 'head3'
        self.hit_layers.append((head, p.worldTransform().inverted()[0], box))
        self.draw_image(p, self.images[head], box)
        p.restore()
        for born, start, drift in self.hearts:
            age = (now - born) / 1.1
            color = QColor('#ff78a6')
            color.setAlphaF(max(0, 1 - age))
            p.setPen(color)
            font = QFont('Segoe UI Symbol')
            font.setPixelSize(max(13, round(self.size * .10)))
            p.setFont(font)
            p.drawText(start + QPoint(round(drift * age), -round(self.size * (.04 + .28 * age))), '♥')
        if now < self.bubble_until:
            p.setFont(QFont('Microsoft YaHei', 10))
            bounds = p.fontMetrics().boundingRect(self.message)
            w = min(self.width() - 8, bounds.width() + 28)
            rect = QRectF((self.width() - w) / 2, max(4, y - 40), w, 34)
            p.setPen(Qt.PenStyle.NoPen)
            p.setBrush(QColor('#212121'))
            p.drawRoundedRect(rect, 12, 12)
            p.setPen(QColor('#e8e8e8'))
            p.drawText(rect, Qt.AlignmentFlag.AlignCenter, self.message)

    def hit_layer(self, position):
        for key, inverse, box in reversed(self.hit_layers):
            point = inverse.map(position)
            image = self.masks[key]
            scale = min(box.width() / image.width(), box.height() / image.height())
            left = box.center().x() - image.width() * scale / 2
            top = box.bottom() - image.height() * scale
            x = math.floor((point.x() - left) / scale)
            y = math.floor((point.y() - top) / scale)
            if image.rect().contains(x, y) and image.pixelColor(x, y).alpha() > 20:
                return key
        return ''

    def leaveEvent(self, event):
        self.stroke_point = None
        self.stroke_distance = 0
        super().leaveEvent(event)

    def mousePressEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton:
            if not self.hit_layer(event.position()):
                return
            self.click_sound()
            self.drag_start = event.globalPosition().toPoint() - self.pos()
            self.dragged = False
            if self.react:
                self.pressed_until = time.monotonic() + CONFIG['hold'] / 1000

    def mouseMoveEvent(self, event):
        if self.drag_start is not None:
            target = event.globalPosition().toPoint() - self.drag_start
            if (target - self.pos()).manhattanLength() > 3:
                self.dragged = True
            self.move(target)
            return
        if event.buttons() or not self.hit_layer(event.position()).startswith('head'):
            self.stroke_point = None
            self.stroke_distance = 0
            return
        point = event.position()
        if self.stroke_point is not None:
            self.stroke_distance += (point - self.stroke_point).manhattanLength()
        self.stroke_point = point
        now = time.monotonic()
        if self.stroke_distance >= self.size * .09 and now - self.last_heart > .25:
            self.happy_until = now + 1.15
            self.last_heart = now
            self.stroke_distance = 0
            for _ in range(3):
                self.hearts.append((now, point.toPoint() + QPoint(random.randint(-9, 9), random.randint(-5, 5)),
                                    random.uniform(-.14, .14) * self.size))
            self.update()

    def mouseReleaseEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton:
            if self.drag_start is not None and not self.dragged:
                self.message = random.choice(CONFIG['lines'])
                self.bubble_until = time.monotonic() + CONFIG['bubbleMs'] / 1000
            if self.drag_start is not None and not self.dragged and self.hit_layer(event.position()):
                self.click_sound(released=True)
            self.drag_start = None
            self.settings.setValue('position', self.pos())

    def contextMenuEvent(self, event):
        self.menu.exec(event.globalPos())


def main():
    app = QApplication(sys.argv)
    app.setQuitOnLastWindowClosed(False)
    probe = QLocalSocket()
    probe.connectToServer('CyberAkiStandalone-v1')
    if probe.waitForConnected(300):
        return
    server = QLocalServer()
    QLocalServer.removeServer('CyberAkiStandalone-v1')
    server.listen('CyberAkiStandalone-v1')
    pet = Pet()
    app.setWindowIcon(pet.make_icon())
    pet.show()
    if '--smoke-test' in sys.argv:
        QTimer.singleShot(1200, app.quit)
    app.exec()


if __name__ == '__main__':
    main()
