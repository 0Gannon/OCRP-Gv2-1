import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Maximize2, 
  Minimize2, 
  RotateCw, 
  ZoomIn, 
  ZoomOut, 
  Compass, 
  MapPin, 
  Layers, 
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Info,
  Eye
} from 'lucide-react';
import { Property, VirtualTourData, VirtualTourRoom } from '../../types';

interface VirtualTourModalProps {
  property: Property;
  onClose: () => void;
}

export const VirtualTourModal: React.FC<VirtualTourModalProps> = ({
  property,
  onClose
}) => {
  const tourData: VirtualTourData = property.virtualTour || {
    type: 'interactive_360',
    title: `${property.title} 3D Tour`,
    rooms: [
      {
        id: 'main',
        name: 'Primary Living & Balcony View',
        description: 'Breathtaking ocean panoramas and open concept coastal living space.',
        panoramaUrl: property.featuredImage
      }
    ]
  };

  const [activeRoomIndex, setActiveRoomIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isAutoRotating, setIsAutoRotating] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const activeRoom = tourData.rooms[activeRoomIndex] || tourData.rooms[0];
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-rotation effect
  useEffect(() => {
    if (!isAutoRotating || isDragging) return;
    const interval = setInterval(() => {
      setPanOffset(prev => ({
        ...prev,
        x: (prev.x + 0.15) % 100
      }));
    }, 50);
    return () => clearInterval(interval);
  }, [isAutoRotating, isDragging]);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const deltaX = (e.clientX - dragStart.x) * 0.25;
    const deltaY = (e.clientY - dragStart.y) * 0.2;
    setPanOffset(prev => ({
      x: prev.x + deltaX,
      y: Math.max(-20, Math.min(20, prev.y + deltaY))
    }));
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    const deltaX = (e.touches[0].clientX - dragStart.x) * 0.35;
    const deltaY = (e.touches[0].clientY - dragStart.y) * 0.3;
    setPanOffset(prev => ({
      x: prev.x + deltaX,
      y: Math.max(-20, Math.min(20, prev.y + deltaY))
    }));
    setDragStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!isFullscreen) {
      if (containerRef.current.requestFullscreen) {
        containerRef.current.requestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
      setIsFullscreen(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-fadeIn">
      <div 
        ref={containerRef}
        className="relative bg-slate-900 rounded-3xl max-w-6xl w-full h-[88vh] shadow-2xl border border-slate-700 overflow-hidden flex flex-col select-none"
      >
        {/* Top Overlay Bar */}
        <div className="absolute top-0 left-0 right-0 z-30 bg-slate-950/80 backdrop-blur-sm p-4 sm:p-6 flex items-center justify-between text-white pointer-events-auto border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <Compass className="w-5 h-5 animate-spin-slow" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-300 bg-teal-500/20 px-2 py-0.5 rounded border border-teal-500/30">
                  3D Virtual Walkthrough
                </span>
                <span className="text-xs text-slate-300 hidden sm:inline">• {property.title}</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white font-['Outfit'] mt-0.5">
                {activeRoom.name}
              </h3>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Auto-rotation toggle */}
            <button
              onClick={() => setIsAutoRotating(!isAutoRotating)}
              className={`p-2 rounded-xl text-xs font-semibold flex items-center space-x-1 transition cursor-pointer ${
                isAutoRotating ? 'bg-teal-500 text-slate-950' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
              }`}
              title="Toggle Auto-Rotation"
            >
              <RotateCw className="w-4 h-4" />
              <span className="hidden md:inline">{isAutoRotating ? 'Auto-Rotate ON' : 'Rotate OFF'}</span>
            </button>

            {/* Fullscreen toggle */}
            <button
              onClick={toggleFullscreen}
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
              title="Toggle Fullscreen"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {/* Close button */}
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-[#cf7166] text-slate-300 hover:text-white transition cursor-pointer"
              title="Close 3D Tour"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 360 Viewer Canvas Area */}
        <div 
          className="relative flex-1 bg-slate-950 overflow-hidden cursor-grab active:cursor-grabbing"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {tourData.embedUrl ? (
            // External Matterport or Kuula Iframe
            <iframe
              src={tourData.embedUrl}
              title={tourData.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; xr-spatial-tracking"
              allowFullScreen
            />
          ) : (
            // Immersive 360 Panoramic Simulation Viewer
            <div 
              className="absolute inset-0 w-full h-full bg-cover transition-transform duration-75 ease-out"
              style={{
                backgroundImage: `url('${activeRoom.panoramaUrl}')`,
                backgroundPosition: `${50 + panOffset.x * 0.8}% ${50 + panOffset.y * 0.8}%`,
                backgroundSize: `${160 * zoomLevel}% auto`,
                transform: `scale(${zoomLevel})`
              }}
            >
              {/* Spherical curvature lighting simulation */}
              <div className="absolute inset-0 bg-radial from-transparent via-slate-950/20 to-slate-950/70 pointer-events-none"></div>

              {/* Interactive Room Transition Hotspot */}
              <div 
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto"
                style={{
                  transform: `translate(${-panOffset.x * 3}px, ${-panOffset.y * 3}px)`
                }}
              >
                <div className="group relative flex flex-col items-center">
                  <div className="w-10 h-10 rounded-full bg-teal-400 text-slate-950 flex items-center justify-center shadow-lg shadow-teal-400/50 animate-bounce cursor-pointer">
                    <Eye className="w-5 h-5" />
                  </div>
                  <div className="mt-1 px-3 py-1 rounded-full bg-slate-900/90 text-white text-[11px] font-bold border border-teal-500/50 shadow-md whitespace-nowrap">
                    {activeRoom.name}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Floating Pan Instructions */}
          <div className="absolute top-20 left-4 z-20 pointer-events-none hidden sm:block">
            <span className="bg-slate-900/75 backdrop-blur-md text-slate-300 text-[11px] px-3 py-1.5 rounded-full border border-slate-700/60 shadow">
              Drag mouse or swipe to look 360° around the property
            </span>
          </div>

          {/* Floating Zoom Controls */}
          <div className="absolute right-4 bottom-24 z-20 flex flex-col space-y-1.5 bg-slate-900/80 backdrop-blur-md p-1.5 rounded-xl border border-slate-700 shadow-lg">
            <button
              onClick={() => setZoomLevel(prev => Math.min(1.8, prev + 0.2))}
              className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoomLevel(prev => Math.max(0.8, prev - 0.2))}
              className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Room Switcher Tray */}
        <div className="bg-slate-950 p-4 border-t border-slate-800 z-30">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2 text-xs text-slate-400">
              <Layers className="w-3.5 h-3.5 text-teal-400" />
              <span>Explore Spaces ({tourData.rooms.length} Rooms):</span>
            </div>
            <span className="text-[11px] text-teal-300 font-medium">
              {activeRoom.description}
            </span>
          </div>

          <div className="flex items-center space-x-3 overflow-x-auto pb-1">
            {tourData.rooms.map((room, idx) => {
              const isActive = activeRoomIndex === idx;
              return (
                <button
                  key={room.id}
                  onClick={() => {
                    setActiveRoomIndex(idx);
                    setPanOffset({ x: 0, y: 0 });
                  }}
                  className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-teal-500 text-slate-950 font-bold shadow-lg shadow-teal-500/25 scale-105'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                  }`}
                >
                  <img
                    src={room.panoramaUrl}
                    alt={room.name}
                    className="w-7 h-7 rounded-lg object-cover"
                  />
                  <span>{room.name}</span>
                </button>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
};
