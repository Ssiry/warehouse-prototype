import type { CSSProperties } from "react";

type CrystalFacetStyle = CSSProperties & {
  "--rise": string;
  "--turn": string;
  "--twist": string;
  "--delay": string;
  "--facet": number;
};

const crystalFacets = Array.from({ length: 24 }, (_, index) => ({
  "--rise": `${index * 8 - 92}px`,
  "--turn": `${index * 30}deg`,
  "--twist": `${index * 1.5}deg`,
  "--delay": `${index * -180}ms`,
  "--facet": index,
}));

function CrystalSpiral({ className }: { className: string }) {
  return (
    <div className={`sconce-helix ${className}`}>
      {crystalFacets.map((facet) => (
        <span
          className="sconce-facet"
          key={facet["--facet"]}
          style={facet as CrystalFacetStyle}
        >
          <i />
        </span>
      ))}
    </div>
  );
}

export default function SpiralSconce() {
  return (
    <div className="sconce-scene" aria-hidden="true">
      <div className="sconce-atmosphere" />
      <div className="sconce-scroll-motion">
        <div className="sconce-float">
          <div className="sconce-object">
            <div className="sconce-wall-disc">
              <span className="disc-lathe" />
              <span className="disc-fastener fastener-one" />
              <span className="disc-fastener fastener-two" />
            </div>
            <div className="sconce-bracket" />
            <div className="sconce-brass-column"><i /></div>
            <CrystalSpiral className="helix-back" />
            <CrystalSpiral className="helix-front" />
            <div className="sconce-light-source source-one" />
            <div className="sconce-light-source source-two" />
            <div className="sconce-light-source source-three" />
          </div>
        </div>
      </div>
      <div className="sconce-contact-shadow" />
    </div>
  );
}
