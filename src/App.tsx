import "./index.css";
import { useState, useEffect } from "react";

export function App() {
  const CHANNEL_ID = "UCotsjs7E7GEa9w9eYnWE2bQ";
  const POLL_INTERVAL = 10000; // Check every 10 seconds
  const IFRAME_LOAD_DELAY = 2000; // Wait 2s for iframe to load
  const AUTOPLAY_RETRY_DELAY = 3000; // Wait 3s before retrying with mute

  // Check for video ID in URL params (e.g., ?v=VIDEO_ID)
  const urlParams = new URLSearchParams(window.location.search);
  const urlVideoId = urlParams.get("v");

  const [videoId, setVideoId] = useState<string | null>(urlVideoId);
  const [isLive, setIsLive] = useState<boolean | null>(null);
  const [shouldMute, setShouldMute] = useState(false);
  const [playerState, setPlayerState] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Build embed URL with proper parameters
  const embedUrl =
    videoId && videoId !== "live_stream"
      ? `https://www.youtube.com/embed/${videoId}?enablejsapi=1&autoplay=1&mute=${shouldMute ? 1 : 0}`
      : `https://www.youtube.com/embed/live_stream?channel=${CHANNEL_ID}&enablejsapi=1&autoplay=1&mute=${shouldMute ? 1 : 0}&t=${refreshKey}`;

  const chatUrl = videoId
    ? `https://www.youtube.com/live_chat?v=${videoId}&embed_domain=${window.location.hostname}`
    : "";

  // Main effect: handle YouTube iframe messages and polling
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== "https://www.youtube.com") return;

      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;

        // Track player state changes
        if (data.info?.playerState !== undefined) {
          setPlayerState(data.info.playerState);
        }

        // Check for video ID and live status
        if (data.info?.videoData?.video_id) {
          setVideoId(data.info.videoData.video_id);

          // Check multiple indicators for live status
          // Must be playable without errors to be truly live
          const isStreamLive =
            (data.info?.videoData?.isLive === true ||
              data.info?.videoData?.isWindowedLive === true ||
              data.info?.videoData?.allowLiveDvr === true ||
              data.info?.duration === 0) &&
            data.info?.videoData?.isPlayable === true &&
            data.info?.videoData?.errorCode === null;

          setIsLive(isStreamLive);
        }
      } catch (e) {
        // Ignore parsing errors from other postMessage sources
      }
    };

    // Request video info from iframe
    const requestVideoInfo = () => {
      const iframe = document.querySelector("iframe");
      if (iframe?.contentWindow) {
        iframe.contentWindow.postMessage('{"event":"listening","id":1}', "*");
      }
    };

    window.addEventListener("message", handleMessage);

    // Initial request after iframe loads
    const initialTimer = setTimeout(requestVideoInfo, IFRAME_LOAD_DELAY);

    // Poll for live status when offline
    const pollInterval = setInterval(() => {
      if (isLive === false) {
        setRefreshKey((prev) => prev + 1);
        setTimeout(requestVideoInfo, IFRAME_LOAD_DELAY);
      }
    }, POLL_INTERVAL);

    return () => {
      window.removeEventListener("message", handleMessage);
      clearTimeout(initialTimer);
      clearInterval(pollInterval);
    };
  }, [isLive]);

  // Detect autoplay failure and retry with mute
  useEffect(() => {
    if (!isLive || playerState === null || shouldMute) return;

    // Player states: -1 (unstarted), 1 (playing), 2 (paused), 3 (buffering)
    const autoplayFailed = playerState === 2 || playerState === -1;

    if (autoplayFailed) {
      const timer = setTimeout(() => {
        setShouldMute(true);
      }, AUTOPLAY_RETRY_DELAY);

      return () => clearTimeout(timer);
    }
  }, [isLive, playerState, shouldMute]);

  return (
    <div className="w-full min-h-screen bg-gray-900 text-white flex flex-col items-center">
      {/* Header */}
      <div className="w-full bg-gray-800 py-3 px-6 flex items-center justify-center gap-3">
        <h1 className="text-xl font-bold">Rhino Slam Live Drone Streams</h1>
        {isLive === true && (
          <span className="flex items-center gap-2 px-3 py-1 bg-red-600 rounded-full text-sm font-semibold">
            <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
            LIVE
          </span>
        )}
        {isLive === false && (
          <span className="px-3 py-1 bg-gray-600 rounded-full text-sm font-semibold">OFFLINE</span>
        )}
      </div>

      {/* Hidden iframe for stream detection - only when offline */}
      {isLive !== true && (
        <div className="hidden">
          <iframe
            src={embedUrl}
            title="YouTube stream detector"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      )}

      {/* Content container */}
      <div className="w-full max-w-[80%] flex flex-col">
        {isLive === true ? (
          <>
            {/* Video player - 16:9 aspect ratio */}
            <div className="w-full bg-black">
              <div className="w-full" style={{ aspectRatio: "16/9" }}>
                <iframe
                  className="w-full h-full"
                  src={embedUrl}
                  title="YouTube video player"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
            </div>

            {/* Live chat */}
            <div className="w-full h-[600px] bg-gray-800 flex flex-col">
              {videoId ? (
                <>
                  <iframe
                    className="w-full flex-1"
                    src={chatUrl}
                    title="YouTube Live Chat"
                    allowFullScreen
                  />
                  <div className="flex justify-center items-center px-4 py-3 bg-gray-700">
                    <a
                      href={`https://accounts.google.com/ServiceLogin?service=youtube&uilel=3&passive=true&continue=https%3A%2F%2Fwww.youtube.com%2Flive_chat%3Fv%3D${videoId}&hl=en`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-6 py-2 bg-blue-600 hover:bg-blue-700 rounded text-sm font-medium transition-colors"
                    >
                      Login to Chat
                    </a>
                  </div>
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-400">
                  Loading chat...
                </div>
              )}
            </div>
          </>
        ) : isLive === false ? (
          <div className="w-full py-20 flex flex-col items-center justify-center text-center">
            <div className="text-6xl mb-4">📡</div>
            <h2 className="text-2xl font-bold mb-2">Stream Offline</h2>
            <p className="text-gray-400">The channel is not currently live. Check back soon!</p>
            <p className="text-sm text-gray-500 mt-4">
              Checking for live streams every 10 seconds...
            </p>
          </div>
        ) : (
          <div className="w-full py-20 flex items-center justify-center">
            <div className="text-gray-400">Loading stream status...</div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
