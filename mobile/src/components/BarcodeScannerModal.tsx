import { CameraView, useCameraPermissions } from 'expo-camera';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

type BarcodeScannerModalProps = {
  visible: boolean;
  title?: string;
  onClose: () => void;
  onScanned: (value: string) => void;
};

export default function BarcodeScannerModal({
  visible,
  title = 'Scan Barcode',
  onClose,
  onScanned,
}: BarcodeScannerModalProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [hasScanned, setHasScanned] = useState(false);

  function handleScanned(data: string) {
    if (hasScanned) {
      return;
    }
    setHasScanned(true);
    onScanned(data);
  }

  function closeModal() {
    setHasScanned(false);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.backdrop}>
        <View style={styles.container}>
          <Text style={styles.title}>{title}</Text>

          {permission === null ? (
            <View style={styles.centered}>
              <ActivityIndicator />
              <Text style={styles.infoText}>Checking camera permission...</Text>
            </View>
          ) : null}

          {permission && !permission.granted ? (
            <View style={styles.centered}>
              <Text style={styles.infoText}>
                Camera permission is required to scan barcodes.
              </Text>
              <Pressable style={styles.primaryButton} onPress={() => void requestPermission()}>
                <Text style={styles.primaryButtonText}>Allow Camera</Text>
              </Pressable>
            </View>
          ) : null}

          {permission?.granted ? (
            <>
              <View style={styles.cameraFrame}>
                <CameraView
                  style={styles.camera}
                  facing="back"
                  onBarcodeScanned={hasScanned ? undefined : (event) => handleScanned(event.data)}
                  barcodeScannerSettings={{
                    barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'],
                  }}
                />
              </View>

              {hasScanned ? (
                <Pressable style={styles.primaryButton} onPress={() => setHasScanned(false)}>
                  <Text style={styles.primaryButtonText}>Scan Again</Text>
                </Pressable>
              ) : (
                <Text style={styles.infoText}>Point camera at product barcode.</Text>
              )}
            </>
          ) : null}

          <Pressable style={styles.secondaryButton} onPress={closeModal}>
            <Text style={styles.secondaryButtonText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 16,
  },
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 10,
  },
  cameraFrame: {
    borderRadius: 10,
    overflow: 'hidden',
    height: 280,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  camera: {
    flex: 1,
  },
  infoText: {
    color: '#4b5563',
    textAlign: 'center',
  },
  primaryButton: {
    backgroundColor: '#1d4ed8',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#374151',
    fontWeight: '600',
  },
});
