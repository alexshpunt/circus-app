// Synthetic Review session. Resolve excerpts against the rendered Markdown.
function photoWalk(link=''){
  return `Start at the bakery just before sunrise. Follow the delivery bikes down to the river. Give yourself **ten minutes** at the first corner. The same patch of pavement will look different once the shutters go up. You can spend the rest of the morning walking back through the market.

## Look for a recurring shape

Pick one shape you can find in very different places. For example, start with the round window in the bakery door. Look for its echo in a bike wheel, the top of a coffee cup and a coil of rope on the quay. That gives the final pictures a connection even if the light changes halfway through the walk.

At the corner, stand where you can see both sides of the street. Take a picture before anyone comes into view. Wait for a person to cross the bright part of the frame. Compare the two shots before you move on. Sometimes the empty street tells you more.

${link}## Three shots to try at the river

- A wide view from the footbridge. Leave room for the first boat to enter the frame.
- A reflection in the water. Turn the phone upside down and bring the lens close to the railing.
- A detail on the bank. Look for a wet footprint or the knot that holds a boat in place.

If the surface is perfectly still, wait for a wake to pass through the reflection. Take one picture while you can still recognize the buildings and another when only the colors remain. You can decide later which one belongs in the series.

## When the market opens

Walk through once without taking any pictures. Notice where the light comes through the gaps between stalls. On the way back, stop at just one of those gaps and let the scene change in front of you.

Ask a vendor if you can photograph their hands as they work. Explain what you’re making and offer to send them a copy. If they say no, thank them and move on.

Try switching to portrait mode for every close-up. Check the edges of the subject before you leave. Fine details like the strings on a parcel or the tips of herbs can disappear into the blur.

If it starts to rain, head for the covered arcade. From there you can photograph the street through a curtain of water. The puddles just outside the awning will catch the colors of the stalls behind you.

## Put five pictures together

Start with the image that makes you want to know what happens next. That might be a hand reaching through the bakery window rather than a wide view of the street. Save the wide view for the second frame so the viewer can place the first one.

Lay the pictures out in a row. Cover the middle one with your hand. If the sequence still makes sense, try a more surprising picture in that spot. You might find that the abstract reflection works better here than the boat.

End with a quiet image. The empty coffee cup on the bakery step would bring you back to the beginning without showing the same scene twice.

For a final check, send the five pictures to a friend without captions. Ask where they think the walk began and ended, and which two pictures they remember. Use their answers to decide whether you need a caption at all.`;
}
module.exports={
  title:'Morning photo walk',
  user:'Plan a morning photo walk from the bakery to the river and back through the market. I have a phone and want to come home with a series of five pictures.',
  text:photoWalk(),
  withShotList:photoWalk('[Shot list.md](#shot-list)\n\n'),
  notes:[
    ['delivery bikes','👍'],
    ['ten minutes','','I only have an hour. Make this five.'],
    ['its echo','❓'],
    ['Wait for a person to cross the bright part of the frame.','💡'],
    ['upside down','❓','What changes if I rotate the phone?'],
    ['Ask a vendor if you can photograph their hands as they work. Explain what you’re making and offer to send them a copy. If they say no, thank them and move on.','🚫'],
    ['portrait mode','👎'],
    ['covered arcade','👍','Keep this as the rainy day route.'],
    ['Cover the middle one with your hand.','','Give me an example of a picture to swap in.']
  ]
};
