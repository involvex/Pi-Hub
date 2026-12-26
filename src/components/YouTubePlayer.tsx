import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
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

function youtubeErrorMessage(code: number): string {
  switch (code) {
    case 2:
      return "That YouTube video ID is invalid.";
    case 5:
      return "The YouTube player could not play this video.";
    case 100:
      return "This YouTube video is unavailable or private.";
    case 101:
    case 150:
      return "The video owner disabled playback on other sites.";
    case 153:
      return "YouTube blocked this embed because the page did not identify itself.";
    default:
      return "This YouTube video could not be played here.";
  }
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
              iframe.setAttribute(
                "referrerpolicy",
                "strict-origin-when-cross-origin",
              );
              iframe.className = "h-full w-full border-0";
              iframeElRef.current = iframe;
              if (attachControls) {
                youtubeIframeRef.current = iframe;
              }
            },
            onError: (event) => {
              if (!cancelled) {
                setError(youtubeErrorMessage(event.data));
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

  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;

  return (
    <div className={`relative bg-black ${className}`}>
      <div ref={hostRef} className="h-full w-full" />
      {error ? (
        <div className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-3 bg-black/85 px-4 py-3 text-sm text-white">
          <p>{error}</p>
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 focus-ring"
          >
            <ExternalLink className="h-4 w-4" />
            Watch on YouTube
          </a>
        </div>
      ) : null}
    </div>
  );
}
