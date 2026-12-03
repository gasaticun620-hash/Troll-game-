import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';

interface MobileControlsProps {
  onLeftChange: (pressed: boolean) => void;
  onRightChange: (pressed: boolean) => void;
  onJumpChange: (pressed: boolean) => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  onLeftChange,
  onRightChange,
  onJumpChange,
}) => {
  const [leftActive, setLeftActive] = useState(false);
  const [rightActive, setRightActive] = useState(false);
  const [jumpActive, setJumpActive] = useState(false);

  const handleLeft = (down: boolean) => {
    setLeftActive(down);
    onLeftChange(down);
  };

  const handleRight = (down: boolean) => {
    setRightActive(down);
    onRightChange(down);
  };

  const handleJump = (down: boolean) => {
    setJumpActive(down);
    onJumpChange(down);
  };

  return (
    <div className="w-full flex items-center justify-between px-4 sm:px-8 py-3 select-none touch-none pointer-events-auto">
      {/* Left & Right D-pad */}
      <div className="flex items-center gap-3 sm:gap-4">
        <button
          type="button"
          aria-label="Move Left"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            handleLeft(true);
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            handleLeft(false);
          }}
          onPointerCancel={() => handleLeft(false)}
          className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 flex items-center justify-center transition-transform duration-75 ${
            leftActive
              ? 'bg-[#E11D48] border-[#FDA4AF] text-white scale-95'
              : 'bg-[#211D29]/90 border-[#3E374D] text-[#F5EFE6] active:scale-95'
          }`}
        >
          <ArrowLeft className="w-8 h-8" strokeWidth={2.75} />
        </button>

        <button
          type="button"
          aria-label="Move Right"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            handleRight(true);
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            handleRight(false);
          }}
          onPointerCancel={() => handleRight(false)}
          className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl border-2 flex items-center justify-center transition-transform duration-75 ${
            rightActive
              ? 'bg-[#E11D48] border-[#FDA4AF] text-white scale-95'
              : 'bg-[#211D29]/90 border-[#3E374D] text-[#F5EFE6] active:scale-95'
          }`}
        >
          <ArrowRight className="w-8 h-8" strokeWidth={2.75} />
        </button>
      </div>

      {/* Jump Button */}
      <button
        type="button"
        aria-label="Jump"
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          handleJump(true);
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          handleJump(false);
        }}
        onPointerCancel={() => handleJump(false)}
        className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-2 flex flex-col items-center justify-center gap-0.5 transition-transform duration-75 ${
          jumpActive
            ? 'bg-[#F59E0B] border-[#FDE68A] text-[#131117] scale-95'
            : 'bg-[#211D29]/90 border-[#F59E0B]/70 text-[#FCD34D] active:scale-95'
        }`}
      >
        <ArrowUp className="w-8 h-8" strokeWidth={3} />
        <span className="font-pixel text-xs tracking-wide">JUMP</span>
      </button>
    </div>
  );
};
