import Mux from '@mux/ts';

const mux = new Mux();

export const signPlaybackId = function (playbackId) {
  return mux.jwt.signPlaybackId(playbackId, {
    keyId: process.env.MUX_SIGNING_KEY,
    keySecret: process.env.MUX_PRIVATE_KEY
  })
}
