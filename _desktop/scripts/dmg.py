# Settings read by dmgbuild. Finder needs no automation permission.
import os
app = os.path.abspath("dist/拾光拼图.app")
files = [app]
symlinks = {"Applications": "/Applications"}
icon = os.path.join(app, "Contents/Resources/AppIcon.icns")
format = "UDZO"
filesystem = "HFS+"
background = os.path.abspath("icons/installer.png")
window_rect = ((220, 170), (640, 400))
icon_size = 110
text_size = 14
icon_locations = {"拾光拼图.app": (160, 195), "Applications": (480, 195)}
show_status_bar = False
show_tab_view = False
show_toolbar = False
show_pathbar = False
show_sidebar = False
default_view = "icon-view"
arrange_by = None
