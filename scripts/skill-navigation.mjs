// Exercise real navigation. Historical component examples are kept in the
// Settings archive instead of adding experimental cards to the learner's Home.
export async function chooseSkill(page,selector){
  const card=typeof selector==='string'?page.locator(selector):selector;
  if(!await card.count()){
    await page.locator('[data-nav="settings"]').click();
    const archive=page.locator('#practice-archive');
    await archive.waitFor();
    if(!await archive.evaluate(el=>el.open))await archive.locator(':scope > summary').click();
    await card.waitFor({state:'visible'});
  }
  const search=page.locator('#skill-search');
  if(await search.count()&&await search.inputValue())await search.fill('');
  const panel=card.locator('xpath=ancestor::section[contains(@class,"skill-group")][1]');
  if(await panel.count()&&!await panel.isVisible()){
    const topic=await panel.getAttribute('data-topic');
    await page.locator('.topic-choice').filter({hasText:topic}).first().click();
  }
  const disclosure=card.locator('xpath=ancestor::details[1]');
  if(await disclosure.count()&&!await disclosure.evaluate(el=>el.open))await disclosure.locator(':scope > summary').click();
  await card.click();
}
