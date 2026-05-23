import React, { useState, useEffect, useRef } from 'react';
import { FastForward, Check } from 'lucide-react';

interface StreamingMessageContentProps {
  messageId: string;
  content: string;
  isLast: boolean;
  renderMessageContent: (content: string) => React.ReactNode;
  onAnimationComplete?: () => void;
}

export default function StreamingMessageContent({
  messageId,
  content,
  isLast,
  renderMessageContent,
  onAnimationComplete
}: StreamingMessageContentProps) {
  const [displayedLength, setDisplayedLength] = useState(isLast ? 0 : content.length);
  const [isDone, setIsDone] = useState(!isLast);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const prevContentRef = useRef<string>(content);
  const prevMessageIdRef = useRef<string>(messageId);

  useEffect(() => {
    // If we switched messages, or it is not the last message, show fully
    if (!isLast) {
      setDisplayedLength(content.length);
      setIsDone(true);
      return;
    }

    // If message ID changed or content changed significantly, restart streaming
    if (prevMessageIdRef.current !== messageId) {
      setDisplayedLength(0);
      setIsDone(false);
      prevMessageIdRef.current = messageId;
      prevContentRef.current = content;
    } else if (content !== prevContentRef.current) {
      // If content appended, continue from previous length
      setIsDone(false);
      prevContentRef.current = content;
    }

    if (displayedLength >= content.length) {
      setIsDone(true);
      onAnimationComplete?.();
      return;
    }

    // Set up rapid stream intervals representing LLM generation speeds
    // 3 to 7 characters per 15-25ms yields a steady organic-feeling flow rate
    const tick = () => {
      setDisplayedLength(prev => {
        const remaining = content.length - prev;
        if (remaining <= 0) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          setIsDone(true);
          onAnimationComplete?.();
          return content.length;
        }
        
        // Randomize chunk sizes to simulate varying token sizing and network variance
        const burstSize = Math.floor(Math.random() * 4) + 3; // 3 to 6 chars
        const nextLength = Math.min(content.length, prev + burstSize);
        
        if (nextLength >= content.length) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          setIsDone(true);
          onAnimationComplete?.();
        }
        return nextLength;
      });
    };

    intervalRef.current = setInterval(tick, 18);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [content, isLast, messageId]);

  // Instantly skip animation to satisfy power-users who want immediate responses
  const handleSkip = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setDisplayedLength(content.length);
    setIsDone(true);
    onAnimationComplete?.();
  };

  const visibleText = content.slice(0, displayedLength);

  return (
    <div className="relative group/stream flex flex-col space-y-2" id={`streaming-content-${messageId}`}>
      <div className="select-text prose-sm max-w-none text-[#E4E4E7]/95">
        {renderMessageContent(visibleText)}
        
        {/* Terminal/LLM blinking text block cursor */}
        {!isDone && (
          <span className="inline-block w-1.5 h-3 bg-blue-400 ml-0.5 animate-pulse rounded-sm align-middle" />
        )}
      </div>

      {/* Floating Skip/FastForward control bar on hover during streaming */}
      {!isDone && isLast && (
        <div className="flex items-center space-x-2 pt-1.5 border-t border-[#222222]/40 mt-2 select-none">
          <button
            type="button"
            onClick={handleSkip}
            className="flex items-center space-x-1.5 px-2 py-1 rounded bg-[#1C1C1F] hover:bg-[#27272A] text-[10px] font-mono font-medium text-blue-400 border border-[#2d2d33] transition-colors cursor-pointer"
          >
            <FastForward className="w-3 h-3 text-blue-400" />
            <span>Skip stream effect</span>
          </button>
          <span className="text-[9px] font-mono text-zinc-500 animate-pulse">
            Sovereign Engine typing...
          </span>
        </div>
      )}
    </div>
  );
}
