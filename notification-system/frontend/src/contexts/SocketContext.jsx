import { createContext, useContext, useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [realtimeNotifications, setRealtimeNotifications] = useState([]);

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    const newSocket = io('http://localhost:5000', {
      transports: ['websocket'],
      auth: { token: localStorage.getItem('token') },
    });

    newSocket.on('connect', () => {
      newSocket.emit('join', user._id || user.id);
    });

    newSocket.on('notification', (data) => {
      setRealtimeNotifications((prev) => [data, ...prev].slice(0, 20));
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [user]);

  const clearRealtimeNotification = (id) => {
    setRealtimeNotifications((prev) => prev.filter((n) => n._id !== id));
  };

  return (
    <SocketContext.Provider value={{ socket, realtimeNotifications, clearRealtimeNotification }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
}
