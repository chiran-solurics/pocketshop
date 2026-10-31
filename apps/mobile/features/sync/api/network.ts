import NetInfo from '@react-native-community/netinfo';

// Calls back with true/false whenever the phone goes online or offline. Returns an unsubscribe function.
export function watchConnection(onChange: (online: boolean) => void): () => void {
  return NetInfo.addEventListener((state) => {
    onChange(Boolean(state.isConnected && state.isInternetReachable !== false));
  });
}
