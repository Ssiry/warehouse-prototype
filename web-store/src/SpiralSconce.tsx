export default function SpiralSconce() {
  return (
    <div className="sconce-scene" aria-hidden="true">
      <div className="sconce-wall-light" />
      <div className="sconce-scroll-motion">
        <div className="sconce-float">
          <div className="sconce" >
            <div className="sconce-backplate">
              <span className="sconce-backplate-rim" />
              <span className="sconce-backplate-core" />
              <span className="sconce-screw screw-top" />
              <span className="sconce-screw screw-bottom" />
            </div>
            <div className="sconce-arm" />
            <div className="sconce-stem">
              <span />
            </div>
            <div className="sconce-crystal crystal-lower">
              <div className="crystal-ribbon ribbon-lower">
                <i /><i /><i /><i /><i /><i />
              </div>
              <div className="crystal-edge" />
            </div>
            <div className="sconce-crystal crystal-upper">
              <div className="crystal-ribbon ribbon-upper">
                <i /><i /><i /><i /><i /><i />
              </div>
              <div className="crystal-edge" />
            </div>
            <div className="sconce-light light-top" />
            <div className="sconce-light light-middle" />
            <div className="sconce-light light-bottom" />
          </div>
        </div>
      </div>
      <span className="sconce-ground-shadow" />
    </div>
  );
}
