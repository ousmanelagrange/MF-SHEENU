// @ts-ignore - expo-video présent dans le projet (SDK 58)
// eslint-disable-next-line import/no-unresolved
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect } from "react";
import { View } from "react-native";
import { colors } from "../theme";

export function VideoPlayer({ uri, height = 220 }: { uri: string; height?: number }) {
  const player = useVideoPlayer(uri, (p: any) => {
    p.loop = false;
  });
  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch {
        // ignore
      }
    };
  }, [player]);
  return (
    <View style={{ borderRadius: 8, overflow: "hidden", backgroundColor: colors.indigo900 }}>
      <VideoView
        player={player}
        style={{ width: "100%", height }}
        nativeControls
        contentFit="contain"
        allowsFullscreen
        allowsPictureInPicture
      />
    </View>
  );
}
