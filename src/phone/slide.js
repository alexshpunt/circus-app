// Moves panels with the finger and lets them go on alone. draw(share) paints one place between 0 and 1.
const TIME = 280; // ms for the whole way

module.exports = function createSlide(view, draw) {
  let share = 0,frame;
  function put(next) {
    share = next;
    draw(share);
  }
  return {
    get share() {return share;},
    /** Stops and puts the panels there at once. */
    put(next) {
      view.cancelAnimationFrame(frame);
      put(next);
    },
    /** Resolves at the end. When something else moves the panels before it, this never resolves. */
    to(next) {
      view.cancelAnimationFrame(frame);
      const from = share,way = next - from,time = TIME * Math.sqrt(Math.abs(way));
      if (!way || view.document.hidden || view.matchMedia('(prefers-reduced-motion:reduce)').matches) {
        put(next);
        return Promise.resolve(true);
      }
      return new Promise(resolve => {
        let start;
        function step(now) {
          start ??= now;
          const part = Math.min(1,(now - start) / time);
          put(from + way * (1 - (1 - part) ** 3));
          if (part < 1) frame = view.requestAnimationFrame(step);
          else resolve(true);
        }
        frame = view.requestAnimationFrame(step);
      });
    }
  };
};
