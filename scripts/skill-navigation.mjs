// Drive the public topic disclosures to reach a skill.
export async function chooseSkill(page,selector){
  const card=typeof selector==='string'?page.locator(selector):selector;
  const search=page.locator('#skill-search');
  if(await search.count() && await search.inputValue())await search.fill('');
  const group=card.locator('xpath=ancestor::details[contains(@class,"skill-group")][1]');
  if(await group.count()&&await group.getAttribute('open')===null)await group.locator('summary').click();
  await card.click();
}
