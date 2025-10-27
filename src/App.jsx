import React, { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./App.css";

// Custom delivery marker (Blinkit/Swiggy style)
const deliveryIcon = L.icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/684/684908.png",
  iconSize: [40, 40],
  iconAnchor: [20, 40],
});

function App() {
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const socketRef = useRef(null);
  const [userLocation, setUserLocation] = useState(null);

  useEffect(() => {
    const mapContainer = document.getElementById("map");
    if (!mapContainer || mapRef.current) return;

    // 1️⃣ Initialize map
    const map = L.map(mapContainer, { zoomControl: false }).setView(
      [19.2813, 73.0483], // Default to Bhiwandi
      13
    );
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);

    // 2️⃣ Connect to socket server
    socketRef.current = io("http://localhost:5000", {
      transports: ["websocket"],
      reconnectionAttempts: 5,
    });

    socketRef.current.on("connect", () => {
      console.log("✅ Connected to Socket.io server");
    });

    // 3️⃣ Get accurate geolocation (you provided)
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          setUserLocation({ latitude, longitude });

          // Center map & add marker
          map.setView([latitude, longitude], 17);
          markerRef.current = L.marker([latitude, longitude], {
            icon: deliveryIcon,
          }).addTo(map);

          // Emit location to backend
          socketRef.current.emit("send-location", { latitude, longitude });
        },
        (err) => {
          console.error("❌ Geolocation error:", err);
          alert("Couldn't get exact location. Please allow location access.");
        },
        {
          enableHighAccuracy: true,
          timeout: 20000, // allow GPS accuracy
          maximumAge: 0,
        }
      );
    } else {
      alert("Geolocation not supported in this browser.");
    }

    // 4️⃣ Receive other users’ locations
    socketRef.current.on("receive-location", (data) => {
      const { id, latitude, longitude } = data;
      if (!mapRef.current || id === socketRef.current.id) return;

      if (!markerRef.current[id]) {
        markerRef.current[id] = L.marker([latitude, longitude], {
          icon: deliveryIcon,
        }).addTo(mapRef.current);
      } else {
        markerRef.current[id].setLatLng([latitude, longitude]);
      }
    });

    // 5️⃣ Clean up on unmount
    return () => {
      if (socketRef.current) socketRef.current.disconnect();
      if (mapRef.current) mapRef.current.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div className="w-full h-screen relative bg-gray-100">
      {/* Header */}
      <div className="absolute top-0 left-0 w-full z-10 bg-white shadow-md py-3 flex items-center justify-center">
        <h1 className="text-xl font-bold text-orange-600 flex items-center gap-2">
          🛵 Blinkit-Style Live Tracker
        </h1>
      </div>

      {/* Map */}
      <div id="map" className="w-full h-full rounded-lg" />

      {/* Status card */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-white shadow-lg rounded-2xl px-6 py-4 w-[90%] md:w-[400px] text-center">
        {userLocation ? (
          <>
            <p className="text-gray-700 font-medium">
              📍 Your live location is active!
            </p>
            <p className="text-sm text-gray-500 mt-1">
              Lat: {userLocation.latitude.toFixed(4)} | Lng:{" "}
              {userLocation.longitude.toFixed(4)}
            </p>
          </>
        ) : (
          <p className="text-gray-500">Fetching your location...</p>
        )}
      </div>
    </div>
  );
}

export default App;
