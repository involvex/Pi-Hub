import { useEffect, useRef, useState } from "react";
import { usePiHub } from "../context/PiHubContext";
import {
  loadYouTubeIframeApi,
  type YouTubePlayerInstance,
} from "../utils/youtubeIframeApi";

interface YouTubePlayerProps {
  videoId: string;
  title?: string;
  autoplay?: boolean;
  startSeconds?: number;
  attachControls?: boolean;
  className?: string;
}

export function YouTubePlayer({
  videoId,
  title = "YouTube video",
  autoplay = false,
  startSeconds = 0,
  attachControls = false,
  className = "h-full w-full",
}: YouTubePlayerProps) {
  const { youtubeIframeRef } = usePiHub();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const iframeElRef = useRef<HTMLIFrameElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !videoId) return;

    let cancelled = false;
    setError(null);
    host.replaceChildren();
    const mount = document.createElement("div");
    mount.className = "h-full w-full";
    host.appendChild(mount);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !host.contains(mount)) return;
        const player = new YT.Player(mount, {
          videoId,
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          playerVars: {
            autoplay: autoplay ? 1 : 0,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            origin: window.location.origin,
            start: Math.max(0, Math.floor(startSeconds || 0)),
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              const iframe = event.target.getIframe();
              iframe.title = title;
              iframe.setAttribute(
                "allow",
                "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen",
              );
              iframe.setAttribute("allowfullscreen", "true");
              iframe.className = "h-full w-full border-0";
              iframeElRef.current = iframe;
              if (attachControls) {
                youtubeIframeRef.current = iframe;
              }
            },
            onError: () => {
              if (!cancelled) {
                setError("This YouTube video cannot be played in the embed player.");
              }
            },
          },
        });
        playerRef.current = player;
      })
      .catch(() => {
        if (!cancelled) {
          setError("Could not load the YouTube player.");
        }
      });

    return () => {
      cancelled = true;
      const iframe = iframeElRef.current;
      if (iframe && youtubeIframeRef.current === iframe) {
        youtubeIframeRef.current = null;
      }
      iframeElRef.current = null;
      try {
        playerRef.current?.destroy();
      } catch {
        // Player may already be gone with the host node.
      }
      playerRef.current = null;
      host.replaceChildren();
    };
    // Recreate when the video or autoplay/start options change.
    // attachControls is handled in a separate effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, startSeconds, title, videoId]);

  useEffect(() => {
    const iframe = iframeElRef.current;
    if (!iframe) return;
    if (attachControls) {
      youtubeIframeRef.current = iframe;
      return () => {
        if (youtubeIframeRef.current === iframe) {
          youtubeIframeRef.current = null;
        }
      };
    }
    return undefined;
  }, [attachControls, youtubeIframeRef, videoId]);

  return (
    <div className={`relative bg-black ${className}`}>
      <div ref={hostRef} className="h-full w-full" />
      {error ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 p-4 text-center text-sm text-white">
          {error}
        </div>
      ) : null}
    </div>
  );
}
