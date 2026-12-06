// Drive the public topic selector, not a hidden DOM control.
export async function chooseSkill(page,selector){
  const card=typeof selector==='string'?page.locator(selector):selector;
  const search=page.locator('#skill-search');
  if(await search.count()&&await search.inputValue())await search.fill('');
  const panel=card.locator('xpath=ancestor::section[contains(@class,"skill-group")][1]');
  if(await panel.count()&&!await panel.isVisible()){
    const topic=await panel.getAttribute('data-topic');
    await page.locator('.topic-choice').filter({hasText:topic}).first().click();
  }
  await card.click();
}
