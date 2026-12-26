/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Loader2 } from "lucide-react";
import { PiHubProvider, usePiHub } from "./context/PiHubContext";
import { ShellLayout } from "./components/ShellLayout";
import { MediaPlayerOverlay } from "./components/MediaPlayerOverlay";
import { ToastBar } from "./components/ToastBar";
import { HomeView } from "./views/HomeView";
import { YouTubeView } from "./views/YouTubeView";
import { ArdMediathekView } from "./views/ArdMediathekView";
import { BrowserView } from "./views/BrowserView";
import { LibraryView } from "./views/LibraryView";
import { FilesView } from "./views/FilesView";
import { TorrentsView } from "./views/TorrentsView";
import { RemoteView } from "./views/RemoteView";
import { PluginsView } from "./views/PluginsView";
import { SettingsView } from "./views/SettingsView";

function PiHubApp() {
  const { loaded, activeRoute, isStandaloneRemote } = usePiHub();

  if (!loaded) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#0a0b0e] text-[#f3f5f8]">
        <p className="font-display text-2xl font-bold tracking-tight">Pi-Hub</p>
        <div className="flex items-center gap-2 text-xs text-[#929aa8]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Starting media center…</span>
        </div>
      </div>
    );
  }

  if (isStandaloneRemote) {
    return (
      <>
        <RemoteView />
        <ToastBar />
      </>
    );
  }

  const renderView = () => {
    switch (activeRoute) {
      case "youtube":
        return <YouTubeView />;
      case "ard":
        return <ArdMediathekView />;
      case "browser":
        return <BrowserView />;
      case "library":
        return <LibraryView />;
      case "files":
        return <FilesView />;
      case "torrents":
        return <TorrentsView />;
      case "remote":
        return <RemoteView />;
      case "plugins":
        return <PluginsView />;
      case "settings":
        return <SettingsView />;
      case "home":
      default:
        return <HomeView />;
    }
  };

  return (
    <>
      <ShellLayout>{renderView()}</ShellLayout>
      <MediaPlayerOverlay />
      <ToastBar />
    </>
  );
}

export default function App() {
  return (
    <PiHubProvider>
      <PiHubApp />
    </PiHubProvider>
  );
}
