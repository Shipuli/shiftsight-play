// Photo, type the name. The maker is optional and known aliases count.
(root => {
  const Shift = root.Shift;
  const names = car => {
    const short = car.name.toLowerCase().startsWith(car.make.toLowerCase() + ' ') ? car.name.slice(car.make.length + 1) : car.name;
    // Models the same photo also stands for are right answers too.
    const also = (car.covers || []).flatMap(key => [key.replace(':', ''), key.split(':')[1]]);
    return [...[car.name, short, `${car.make} ${car.model}`, car.model, ...(car.aliases || [])].map(Shift.plain), ...also];
  };
  Shift.mode({
    ...Shift.cars,
    id: 'expert', adds: true, name: 'Expert', description: 'See a photo and type the name. Each one you know gets a pen mark.',
    answerType: 'typed', levels: ['From memory'], placeholder: 'Model name; maker optional',
    check: (car, text) => names(car).includes(Shift.plain(text)),
    pick(car, text) { return this.items().find(o => o.id !== car.id && names(o).includes(Shift.plain(text)))?.id ?? null; },
    partial(car, text) {
      const other = this.item(this.pick(car, text));
      const said = Shift.plain(text).startsWith(Shift.plain(car.make));
      return said || other?.make === car.make ? { part: 'maker', text: `Right maker. It is the ${car.model}.` } : null;
    },
    option(id) { const c = this.item(id); return c && { label: c.name, photo: c }; },
    prompt: c => ({ photos: [c] }),
    ask: () => ({ title: 'Name this car', sub: 'The maker is optional' })
  });
})(typeof window === 'undefined' ? globalThis : window);
