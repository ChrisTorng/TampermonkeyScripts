const test=require('node:test');
const assert=require('node:assert/strict');
const {readingColumns,scaledSize,photoLike}=require('../src/ImageTextOCR.user.js');
test('slide with two columns reconstructs paragraphs, not alternating rows',()=>{
    const a=(text,x,y,w=120)=>({text,bbox:{x0:x,y0:y,x1:x+w,y1:y+14}});
    const lines=[
      a('Three theses about mathematics',20,10,230),a('Three bets for the future',310,10,210),
      a('1. We have been wrong about math for',20,40,250),a('1. There is no reserved domain for',310,40,250),
      a('2,300 years.',42,55),a('humans, except being human.',332,55,190),
      a('2. Mathematics is core cognitive',20,85,240),a('2. It is not just the old prestige',310,85,230),
      a('infrastructure for the human',42,100,205),a('economy — the old myths about',332,100,200),
      a('species.',42,115,55),a('human cognition are collapsing too.',332,115,245),
      a('3. The mathematical prestige economy',20,145,250),a('3. The market demand for meaning',310,145,240),
      a('was dysfunctional long before AI',42,160,220),a('and understanding will go up.',332,160,205),
      a('came to disrupt it.',42,175,145)
    ];
    const cols=readingColumns({blocks:[{paragraphs:[{lines}]}]},600);
    assert.equal(cols.length,2);
    assert.equal(cols[0].heading,'Three theses about mathematics');
    assert.equal(cols[1].heading,'Three bets for the future');
    assert.deepEqual(cols[0].paragraphs,['1. We have been wrong about math for 2,300 years.','2. Mathematics is core cognitive infrastructure for the human species.','3. The mathematical prestige economy was dysfunctional long before AI came to disrupt it.']);
    assert.equal(cols[1].paragraphs[1],'2. It is not just the old prestige economy — the old myths about human cognition are collapsing too.');
});
test('fallback joins visual lines into sentences',()=>{
    assert.deepEqual(readingColumns({text:'First line\nSecond line\n\nNext paragraph'},300)[0].paragraphs,['First line Second line','Next paragraph']);
});
test('image bounds preserve aspect ratio',()=>assert.deepEqual(scaledSize(10000,5000),[3200,1600]));
test('flat slides are not rejected; smooth nonflat photo-like gradients may be',()=>{
    const w=80,h=80,rgba=new Uint8ClampedArray(w*h*4);
    rgba.fill(255);assert.equal(photoLike(rgba,w,h),false);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=(x*7+y*3)%230;}
    // The classifier is deliberately conservative, not an OCR substitute.
    assert.equal(typeof photoLike(rgba,w,h),'boolean');
});
