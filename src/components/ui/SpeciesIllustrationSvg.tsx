import React, { useState } from 'react';
import type { SpeciesRecord } from '../../types/ocean';

export const SpeciesVisual: React.FC<{
  species: SpeciesRecord;
  className?: string;
}> = ({ species, className = 'w-full h-44' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (species.imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden rounded-lg bg-[#071320] border border-sky-200/15 ${className}`}>
        <img
          src={species.imageUrl}
          alt={`${species.commonName} (${species.scientificName})`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/75 to-transparent pointer-events-none" />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-sky-200/15 flex items-center justify-center p-4 ${className}`}
      style={{
        background: `radial-gradient(circle at 35% 30%, ${species.primaryColor}28, #06111c 75%)`,
      }}
      role="img"
      aria-label={`Anatomical silhouette of ${species.commonName}`}
    >
      <svg viewBox="0 0 240 120" className="w-full h-full max-h-36">
        {species.archetype === 'jellyfish' && (
          <g fill="none" stroke={species.accentColor} strokeWidth="2">
            <path d="M80 48 C80 20, 160 20, 160 48 Z" fill={species.primaryColor} fillOpacity="0.65" />
            <path d="M92 48 C88 76, 98 92, 90 112" strokeOpacity="0.7" />
            <path d="M110 48 C108 78, 114 96, 108 114" strokeOpacity="0.8" />
            <path d="M128 48 C134 80, 124 98, 132 115" strokeOpacity="0.75" />
            <path d="M148 48 C150 75, 142 94, 150 110" strokeOpacity="0.65" />
          </g>
        )}
        {species.archetype === 'sea-turtle' && (
          <g>
            <ellipse cx="124" cy="60" rx="44" ry="26" fill={species.primaryColor} stroke={species.secondaryColor} strokeWidth="2" />
            <path d="M164 56 C182 52, 192 58, 184 68 C176 74, 166 68, 164 64 Z" fill={species.secondaryColor} />
            <path d="M138 38 C148 16, 168 18, 152 44 Z" fill={species.primaryColor} />
            <path d="M136 82 C148 104, 166 102, 152 76 Z" fill={species.primaryColor} />
            <path d="M84 48 C68 42, 64 54, 80 58 Z" fill={species.primaryColor} />
          </g>
        )}
        {species.archetype === 'ray' && (
          <g>
            <path d="M55 60 L124 22 L168 60 L124 98 Z" fill={species.primaryColor} stroke={species.secondaryColor} strokeWidth="1.5" />
            <path d="M55 60 L18 62" stroke={species.primaryColor} strokeWidth="3" strokeLinecap="round" />
            <circle cx="152" cy="54" r="2.5" fill={species.secondaryColor} />
          </g>
        )}
        {(species.archetype === 'shark' || species.archetype === 'barracuda') && (
          <g>
            <path
              d="M42 64 C74 44, 145 42, 194 60 C150 76, 76 74, 42 64 Z"
              fill={species.primaryColor}
            />
            <path d="M112 45 L126 20 L134 45 Z" fill={species.primaryColor} />
            <path d="M44 64 L22 40 L34 64 L24 80 Z" fill={species.accentColor} />
            <path d="M138 66 L122 86 L146 68 Z" fill={species.secondaryColor} />
            <circle cx="174" cy="57" r="2.4" fill="#f8fafc" />
          </g>
        )}
        {(species.archetype === 'humpback-whale' || species.archetype === 'dolphin') && (
          <g>
            <path
              d="M40 62 C78 36, 154 38, 202 58 C164 78, 86 80, 40 62 Z"
              fill={species.primaryColor}
            />
            <path d="M138 70 C122 98, 108 104, 118 72 Z" fill={species.secondaryColor} />
            <path d="M98 44 L106 30 L114 44 Z" fill={species.primaryColor} />
            <path d="M42 62 L20 48 L26 62 L20 76 Z" fill={species.primaryColor} />
          </g>
        )}
        {(species.archetype === 'anglerfish' || species.archetype === 'viperfish' || species.archetype === 'dumbo-octopus' || species.archetype === 'giant-isopod' || species.archetype === 'snailfish') && (
          <g>
            <ellipse cx="122" cy="64" rx="44" ry="28" fill={species.primaryColor} stroke={species.secondaryColor} strokeWidth="1.5" />
            <path d="M78 64 L54 48 L60 64 L54 80 Z" fill={species.secondaryColor} />
            <path d="M150 40 C166 22, 186 24, 186 44" fill="none" stroke={species.secondaryColor} strokeWidth="2" />
            <circle cx="186" cy="46" r="5" fill={species.accentColor} />
            <circle cx="150" cy="56" r="3" fill="#e2e8f0" />
          </g>
        )}
        {(species.archetype === 'reef-fish' || species.archetype === 'angelfish' || species.archetype === 'parrotfish' || species.archetype === 'lionfish') && (
          <g>
            <ellipse cx="122" cy="60" rx="42" ry="26" fill={species.primaryColor} />
            <rect x="102" y="36" width="10" height="48" rx="4" fill={species.secondaryColor} fillOpacity="0.85" />
            <rect x="130" y="37" width="9" height="46" rx="4" fill={species.secondaryColor} fillOpacity="0.85" />
            <path d="M82 60 L56 40 L62 60 L56 80 Z" fill={species.secondaryColor} />
            <path d="M108 35 C120 22, 138 24, 144 38 Z" fill={species.accentColor} />
            <circle cx="148" cy="54" r="3" fill="#0f172a" />
          </g>
        )}
      </svg>
    </div>
  );
};
