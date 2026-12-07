import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
if (Capacitor.isNativePlatform())
  window.TilerNative = {
    async download(blob, name) {
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(reader.error);
        reader.onload = () => resolve(reader.result.split(",")[1]);
        reader.readAsDataURL(blob);
      });
      const file = await Filesystem.writeFile({
        path: "exports/" + name,
        data,
        directory: Directory.Cache,
        recursive: true,
      });
      await Share.share({ title: name, files: [file.uri] });
    },
  };
