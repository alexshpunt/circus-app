function attachShotList(openArtifact){
  $('chat').addEventListener('click',e=>{
    if(!e.target.closest('a[href="#shot-list"]'))return;
    e.preventDefault();
    openArtifact('Shot list.md',`# Morning photo walk

Bakery → river → market → bakery

## Five shots

1. **Bakery door.** Frame a hand reaching through the round window.
2. **Footbridge.** Wait for the first boat to cross the wide frame.
3. **Riverbank.** Catch the shape of the window in a coil of rope.
4. **Market.** Ask before photographing a vendor tying a parcel.
5. **Last stop.** Leave an empty coffee cup on the bakery step.

## If it rains

Photograph the street from under the arcade. Use a reflection in a puddle in place of the boat.`,true);
  });
}
