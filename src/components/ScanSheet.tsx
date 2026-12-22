import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Sheet } from '../ui/Sheet';
import { T } from '../ui/Text';
import { Button } from '../ui/Button';
import { codeFromScan } from '../store/split';

/** Camera drawer that reads a Split bill QR code and hands back the 6-character room code. */
export function ScanSheet({ visible, onClose, onCode }: { visible: boolean; onClose: () => void; onCode: (code: string) => void }) {
  const [perm, ask] = useCameraPermissions();
  const done = useRef(false);
  useEffect(() => {
    if (visible) done.current = false;
  }, [visible]);

  return (
    <Sheet visible={visible} onClose={onClose} title="Scan to join" scroll={false}>
      <View style={{ height: 420, gap: 12 }}>
        {perm?.granted ? (
          <View style={{ flex: 1, borderRadius: 28, overflow: 'hidden', backgroundColor: '#000' }}>
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                const code = codeFromScan(data);
                if (!code || done.current) return;
                done.current = true;
                onCode(code);
              }}
            />
          </View>
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
            <T v="body" tone="soft" align="center">
              The camera is only used to read the QR code. Nothing is recorded or saved.
            </T>
            <Button label="Allow camera" onPress={() => void ask()} />
          </View>
        )}
        <T v="caption" tone="mute" align="center">
          Point the camera at the QR code on your friend's phone.
        </T>
      </View>
    </Sheet>
  );
}
