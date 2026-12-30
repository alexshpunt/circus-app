// A film from a file, as the player of films needs it: the time of each frame, and a frame painted on a canvas.
// The browser gives a frame only after a while. Until then the canvas keeps the last one, and `again` says when to
// paint once more. Frames with marks stay in memory, because the message takes their picture at once.
const {MOVING} = require('files/formats');
// Without a measured rate: the most common one.
const USUAL_FRAME = 1 / 30;
// A window in the background shows no frames, so the wait for one has an end.
const MEASURED_FRAMES = 6,MEASURE_MS = 1000,JUMP_MS = 1000;

/** Frames that arrive later. `grab(moment)` resolves with a picture of the frame, `now` paints the newest one. */
function frames({width,height,starts,length,loops,grab,now,...more}) {
  const kept = new Map();
  let wanted = new Set(),shown;
  async function get(moment) {
    if (!kept.has(moment)) kept.set(moment,grab(moment).then(picture => {
      kept.set(moment,picture);
      return picture;
    }).catch(error => {
      kept.delete(moment);
      throw error;
    }));
    return kept.get(moment);
  }
  const here = moment => {
    const picture = kept.get(moment);
    return picture instanceof Promise ? null : picture;
  };
  function forget() {
    for (const moment of [...kept.keys()]) if (moment !== shown && !wanted.has(moment)) kept.delete(moment);
  }
  return {width,height,starts,length,loops,...more,
    paint(canvas,moment,again) {
      shown = moment;
      const picture = here(moment);
      if (picture) canvas.drawImage(picture,0,0,width,height);
      else if (now?.(canvas)) return;
      else get(moment).then(() => {
        if (shown === moment) again?.();
        forget();
      },() => {});
    },
    /** Holds these frames. */
    keep(moments) {
      wanted = new Set(moments);
      for (const moment of wanted) if (!kept.has(moment)) get(moment).catch(() => {});
      forget();
    }
  };
}

const eventOf = (target,name) => new Promise((done,fail) => {
  const listening = new AbortController(),{signal} = listening;
  function end(act,value) {
    listening.abort();
    act(value);
  }
  target.addEventListener(name,event => end(done,event),{signal});
  target.addEventListener('error',() => end(fail,target.error ?? new Error('Cannot show this film')),{signal});
});

/** Jumps to a time. Returns the time of the new frame there, or nothing if the film shows no other frame than `last`. */
function jump(video,time,last) {
  return new Promise(done => {
    const timer = setTimeout(done,JUMP_MS);
    video.requestVideoFrameCallback(function shown(at,{mediaTime}) {
      if (mediaTime === last) return video.requestVideoFrameCallback(shown);
      clearTimeout(timer);
      done(mediaTime);
    });
    video.currentTime = time;
  });
}

/**
 * The time between two frames: the shortest one of some frames. The film goes back frame by frame and does not play for it:
 * a busy machine skips frames of a film that plays, and then the film has too few of them.
 */
async function frameTime(video) {
  const end = performance.now() + MEASURE_MS;
  let least = Infinity,last = 0;
  // A film with slow frames has none near its start, but its last frame always has one before it.
  for (const start of [Math.min(.5,video.duration),video.duration]) {
    for (let time = start,count = 0; count <= MEASURED_FRAMES && time > 0 && (least === Infinity || performance.now() < end); count++) {
      const shown = await jump(video,time,last);
      if (shown === undefined) break;
      if (shown < last) least = Math.min(least,last - shown);
      last = shown;
      time = shown - .001;
    }
    if (least < Infinity) return least;
  }
  return USUAL_FRAME;
}

async function openVideo(blob) {
  const video = document.createElement('video'),url = URL.createObjectURL(blob);
  Object.assign(video,{muted:true,preload:'auto',playsInline:true,src:url});
  function close() {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
  try {
    return await filmOf(video,close);
  } catch (error) {
    close();
    throw error;
  }
}
async function filmOf(video,close) {
  await eventOf(video,'loadeddata');
  // A film that a browser recorded says its length only after a jump to its end.
  if (!Number.isFinite(video.duration)) {
    video.currentTime = Number.MAX_SAFE_INTEGER;
    await eventOf(video,'seeked');
  }
  const {videoWidth:width,videoHeight:height,duration:length} = video,step = await frameTime(video);
  let queue = Promise.resolve();
  const grab = moment => queue = queue.catch(() => {}).then(async () => {
    const seeked = eventOf(video,'seeked');
    // The middle of the frame, so that a small error of the time does not show the one before.
    video.currentTime = Math.min(length,(moment + .5) * step);
    await seeked;
    const picture = new OffscreenCanvas(width,height);
    picture.getContext('2d').drawImage(video,0,0);
    return picture;
  });
  return frames({width,height,length,loops:false,grab,
    starts:Array.from({length:Math.max(1,Math.round(length / step))},(_,index) => index * step),
    now(canvas) {
      if (video.paused) return false;
      canvas.drawImage(video,0,0,width,height);
      return true;
    },
    // The film has its own clock, with its sound.
    clock:{
      play(time,rate) {
        Object.assign(video,{currentTime:time,playbackRate:rate,muted:false});
        return video.play();
      },
      pause:() => video.pause(),
      rate(next) {video.playbackRate = next},
      time:() => video.ended ? length : video.currentTime
    },
    close
  });
}

/** A GIF or another picture with frames. Nothing for a picture that stands still. */
async function openMoving(blob) {
  if (!window.ImageDecoder || !await ImageDecoder.isTypeSupported(blob.type)) return;
  const decoder = new ImageDecoder({data:await blob.arrayBuffer(),type:blob.type});
  await Promise.all([decoder.tracks.ready,decoder.completed]);
  const {frameCount} = decoder.tracks.selectedTrack,starts = [];
  if (frameCount < 2) return decoder.close();
  let length = 0,size;
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
    const {image} = await decoder.decode({frameIndex});
    size ??= {width:image.displayWidth,height:image.displayHeight};
    starts.push(length);
    // Browsers show a frame without a time for a tenth of a second.
    length += (image.duration || 100_000) / 1e6;
    image.close();
  }
  return frames({...size,starts,length,loops:true,close:() => decoder.close(),
    async grab(moment) {
      const {image} = await decoder.decode({frameIndex:moment}),picture = await createImageBitmap(image);
      image.close();
      return picture;
    }
  });
}

module.exports = {openVideo,openMoving:(path,blob) => MOVING.test(path) ? openMoving(blob) : undefined};
