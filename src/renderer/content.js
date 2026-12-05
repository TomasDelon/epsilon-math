const CATEGORIES = [
  {
    id: "sign",
    name: "Signs & opposites",
    desc: "Negative values, double negatives and implicit signs.",
    icon: "±",
  },
  {
    id: "priority",
    name: "Powers & precedence",
    desc: "Unary minus, exponent scope and operation order.",
    icon: "x²",
  },
  {
    id: "subtract",
    name: "Subtraction",
    desc: "Subtracting negative numbers and whole expressions.",
    icon: "a−b",
  },
  {
    id: "negative",
    name: "Negative distribution",
    desc: "Changing every sign inside parentheses.",
    icon: "−( )",
  },
  {
    id: "coefficient",
    name: "Coefficient distribution",
    desc: "Multiplying all terms, including negative terms.",
    icon: "k( )",
  },
  {
    id: "group",
    name: "Substitution & grouping",
    desc: "Keeping a replacement expression intact.",
    icon: "(x)",
  },
  {
    id: "square",
    name: "Powers of expressions",
    desc: "Binomial identities, products and powers of fractions.",
    icon: "( )²",
  },
  {
    id: "product",
    name: "Products of expressions",
    desc: "Distributing each term and combining like terms.",
    icon: "ab",
  },
  {
    id: "fraction",
    name: "Fractions & domains",
    desc: "Reciprocals, cancellation, negative signs and division by zero.",
    icon: "a/b",
  },
  {
    id: "chain",
    name: "Nested substitutions",
    desc: "Resolving dependencies without dropping parentheses.",
    icon: "a→b",
  },
  {
    id: "absolute",
    name: "Absolute value & roots",
    desc: "Magnitude, principal square roots and real-domain traps.",
    icon: "√x",
  },
  {
    id: "mixed",
    name: "Mixed challenges",
    desc: "Combining several traps in one expression.",
    icon: "∑",
  },
];
/** @type {Array<{id:string,cat:string,given:string[],prompt:string,answer:string,steps:string,wrong:string[][],note:string,condition:string}>} */
const BANK = [];
function q(id, cat, given, prompt, answer, steps, wrong, note, condition = "") {
  BANK.push({ id, cat, given, prompt, answer, steps, wrong, note, condition });
}
// All symbolic equality is understood on the explicitly stated domain.
q(
  "sign-1",
  "sign",
  ["x=-3"],
  "-x",
  "3",
  "-x=-(-3)=3",
  [["-3", "You kept the original sign instead of taking the opposite."]],
  "The opposite of a negative number is positive.",
);
q(
  "sign-2",
  "sign",
  ["x=4"],
  "-x",
  "-4",
  "-x=-(4)=-4",
  [["4", "The minus sign in front of x is still part of the expression."]],
  "Keep the original unary minus.",
);
q(
  "sign-3",
  "sign",
  ["x=-5"],
  "-(-x)",
  "-5",
  "-(-x)=-(-(-5))=-5",
  [["5", "There are two outer negations, so the original value remains."]],
  "Two successive opposites cancel.",
);
q(
  "sign-4",
  "sign",
  ["x=0"],
  "-x",
  "0",
  "-x=-(0)=0",
  [],
  "Zero is its own opposite.",
);
q(
  "sign-5",
  "sign",
  ["x=-2"],
  "3x",
  "-6",
  "3x=3*(-2)=-6",
  [
    ["6", "A positive times a negative is negative."],
    ["32", "3x means multiplication, not concatenation."],
  ],
  "A coefficient next to a variable indicates multiplication.",
);
q(
  "sign-6",
  "sign",
  ["x=-4"],
  "-3x",
  "12",
  "-3x=(-3)*(-4)=12",
  [["-12", "The two negative factors give a positive product."]],
  "Count the signs of both factors.",
);
q(
  "sign-7",
  "sign",
  ["x=-1/2"],
  "-x",
  "1/2",
  "-x=-(-1/2)=1/2",
  [
    ["-1/2", "Taking the opposite changes the sign of the fraction."],
    ["2", "The opposite is not the reciprocal."],
  ],
  "Negation changes sign, not magnitude.",
);
q(
  "sign-8",
  "sign",
  ["a=-2", "b=3"],
  "-ab",
  "6",
  "-ab=-((-2)*3)=6",
  [["-6", "The minus in front of the product must also be applied."]],
  "The expression is the opposite of the whole product.",
);
q(
  "priority-1",
  "priority",
  ["x=-2"],
  "x^2",
  "4",
  "x^2=(-2)^2=4",
  [
    [
      "-4",
      "The negative value must be enclosed in parentheses before squaring.",
    ],
  ],
  "A negative base squared is positive.",
);
q(
  "priority-2",
  "priority",
  ["x=-3"],
  "-x^2",
  "-9",
  "-x^2=-((-3)^2)=-9",
  [
    [
      "9",
      "You squared the outer minus. Exponentiation comes before that minus.",
    ],
  ],
  "The outer minus is not inside the square.",
);
q(
  "priority-3",
  "priority",
  ["x=-3"],
  "(-x)^2",
  "9",
  "(-x)^2=(-(-3))^2=9",
  [["-9", "The entire opposite is the base of the square."]],
  "Parentheses change the scope of the exponent.",
);
q(
  "priority-4",
  "priority",
  ["x=-2"],
  "x^3",
  "-8",
  "x^3=(-2)^3=-8",
  [["8", "An odd power of a negative number is negative."]],
  "Odd powers preserve the sign.",
);
q(
  "priority-5",
  "priority",
  ["x=-2"],
  "-x^3",
  "8",
  "-x^3=-((-2)^3)=8",
  [["-8", "You did not apply the minus outside the cube."]],
  "First cube, then take the opposite.",
);
q(
  "priority-6",
  "priority",
  ["x=-2"],
  "2x^2",
  "8",
  "2x^2=2*(-2)^2=8",
  [
    ["16", "Only x is squared, not the coefficient 2."],
    ["-8", "The square of -2 is positive."],
  ],
  "The coefficient multiplies the squared value.",
);
q(
  "priority-7",
  "priority",
  ["x=-2"],
  "(2x)^2",
  "16",
  "(2x)^2=(2*(-2))^2=16",
  [["8", "The parentheses include the coefficient in the square."]],
  "Square the entire product.",
);
q(
  "priority-8",
  "priority",
  ["x=-2"],
  "2+3x^2",
  "14",
  "2+3x^2=2+3*((-2)^2)=14",
  [
    ["20", "Addition must come after multiplication."],
    ["-10", "The squared negative value is positive."],
  ],
  "Powers first, then multiplication, then addition.",
);
q(
  "priority-9",
  "priority",
  ["x=-2"],
  "x^0",
  "1",
  "x^0=(-2)^0=1",
  [
    ["0", "A nonzero number raised to the zeroth power equals 1."],
    ["-1", "The base includes the negative sign."],
  ],
  "Every nonzero base raised to power zero is 1.",
);
q(
  "priority-10",
  "priority",
  ["x=-2"],
  "x^(-2)",
  "1/4",
  "x^(-2)=1/((-2)^2)=1/4",
  [
    ["4", "A negative exponent requires a reciprocal."],
    ["-1/4", "An even power of a negative base is positive."],
  ],
  "A negative exponent reverses the power into a reciprocal.",
);
q(
  "subtract-1",
  "subtract",
  ["a=5", "b=-3"],
  "a-b",
  "8",
  "a-b=5-(-3)=8",
  [["2", "Subtracting a negative number means adding its opposite."]],
  "Keep the subtraction sign and the sign of the substituted value.",
);
q(
  "subtract-2",
  "subtract",
  ["a=-5", "b=-3"],
  "a-b",
  "-2",
  "a-b=(-5)-(-3)=-2",
  [["-8", "The second negative number is being subtracted, not added."]],
  "Two adjacent minus signs become addition.",
);
q(
  "subtract-3",
  "subtract",
  ["a=-2", "b=4"],
  "a-b",
  "-6",
  "a-b=(-2)-4=-6",
  [["2", "Subtraction is not commutative."]],
  "Subtract b from a, in the specified order.",
);
q(
  "subtract-4",
  "subtract",
  ["a=2", "b=-4"],
  "b-a",
  "-6",
  "b-a=(-4)-2=-6",
  [["6", "You reversed the operands."]],
  "The order of subtraction matters.",
);
q(
  "subtract-5",
  "subtract",
  ["x=-3"],
  "x^2-x",
  "12",
  "x^2-x=(-3)^2-(-3)=12",
  [
    ["6", "The last term subtracts a negative value."],
    ["-6", "The first term also needs parentheses before squaring."],
  ],
  "Substitute the value at every occurrence of x.",
);
q(
  "subtract-6",
  "subtract",
  ["a=-2", "b=-5"],
  "-a-b",
  "7",
  "-a-b=-(-2)-(-5)=7",
  [
    ["-3", "The subtraction of b has to change its negative sign."],
    ["3", "The minus before a is separate from the minus before b."],
  ],
  "Resolve each signed term separately.",
);
q(
  "subtract-7",
  "subtract",
  ["x=-2"],
  "1-x-3",
  "0",
  "1-x-3=1-(-2)-3=0",
  [
    [
      "-4",
      "You treated the negative value of x as an ordinary positive subtraction.",
    ],
  ],
  "Substitute before simplifying.",
);
q(
  "subtract-8",
  "subtract",
  ["a=x+2", "b=x-3"],
  "a-b",
  "5",
  "a-b=(x+2)-(x-3)=x+2-x+3=5",
  [
    ["-1", "Subtracting b changes both terms of b."],
    ["2x-1", "The x term in b must also change sign."],
  ],
  "Subtraction of a group applies to every term in the group.",
);
q(
  "negative-1",
  "negative",
  ["b=1-x"],
  "-b",
  "x-1",
  "-b=-(1-x)=-1+x=x-1",
  [["-1-x", "You negated the first term but not the second."]],
  "Distribute -1 to every term: 1 becomes -1, and -x becomes +x.",
);
q(
  "negative-2",
  "negative",
  ["b=1+x"],
  "-b",
  "-1-x",
  "-b=-(1+x)=-1-x",
  [["-1+x", "You left the second term unchanged."]],
  "Both positive terms become negative.",
);
q(
  "negative-3",
  "negative",
  ["b=-1+x"],
  "-b",
  "1-x",
  "-b=-(-1+x)=1-x",
  [
    ["1+x", "The positive x must also become negative."],
    ["-1-x", "The original negative constant becomes positive."],
  ],
  "Reverse every term sign.",
);
q(
  "negative-4",
  "negative",
  ["b=-1-x"],
  "-b",
  "1+x",
  "-b=-(-1-x)=1+x",
  [["1-x", "The second negative term must also become positive."]],
  "Negation changes both negative terms to positive.",
);
q(
  "negative-5",
  "negative",
  ["b=x-y+z"],
  "-b",
  "-x+y-z",
  "-b=-(x-y+z)=-x+y-z",
  [
    ["-x-y+z", "Only the first sign was changed."],
    ["-x+y+z", "The final +z must also become -z."],
  ],
  "Distribute the minus over all three terms.",
);
q(
  "negative-6",
  "negative",
  ["b=x-1"],
  "a-b",
  "a-x+1",
  "a-b=a-(x-1)=a-x+1",
  [["a-x-1", "You did not negate the constant inside b."]],
  "The minus before b acts on the entire replacement.",
);
q(
  "negative-7",
  "negative",
  ["b=2x-3"],
  "-b+1",
  "4-2x",
  "-b+1=-(2x-3)+1=-2x+3+1=4-2x",
  [["-2x-2", "The -3 inside b changes to +3."]],
  "Distribute the negative, then combine constants.",
);
q(
  "negative-8",
  "negative",
  ["b=2-(x+1)"],
  "-b",
  "x-1",
  "-b=-(2-(x+1))=-2+(x+1)=x-1",
  [
    ["-x-3", "The inner subtraction must become addition."],
    ["x-3", "The inner +1 remains positive when the inner group is added."],
  ],
  "Respect nested parentheses; negate the outer terms first.",
);
q(
  "negative-9",
  "negative",
  ["a=x-2", "b=1-x"],
  "-(a-b)",
  "3-2x",
  "-(a-b)=-((x-2)-(1-x))=-(2x-3)=3-2x",
  [
    ["-3-2x", "The constant term also changes sign."],
    ["-1", "The subtraction inside the outer group needs distribution."],
  ],
  "Handle the two layers of negation one at a time.",
);
q(
  "coefficient-1",
  "coefficient",
  ["a=x+1"],
  "2a",
  "2x+2",
  "2a=2*(x+1)=2x+2",
  [["2x+1", "The coefficient must multiply the constant as well."]],
  "Multiply every term by 2.",
);
q(
  "coefficient-2",
  "coefficient",
  ["a=x-3"],
  "4a",
  "4x-12",
  "4a=4*(x-3)=4x-12",
  [["4x-3", "You distributed the factor to only one term."]],
  "Both terms receive the factor 4.",
);
q(
  "coefficient-3",
  "coefficient",
  ["a=x+2"],
  "-3a",
  "-3x-6",
  "-3a=(-3)*(x+2)=-3x-6",
  [
    ["-3x+6", "The factor is negative for both terms."],
    ["-3x+2", "The constant was not multiplied."],
  ],
  "Distribute the entire negative coefficient.",
);
q(
  "coefficient-4",
  "coefficient",
  ["a=x-2"],
  "-3a",
  "-3x+6",
  "-3a=(-3)*(x-2)=-3x+6",
  [["-3x-6", "A negative factor times a negative constant is positive."]],
  "Multiply each term with its sign.",
);
q(
  "coefficient-5",
  "coefficient",
  ["a=2x-3y+1"],
  "2a",
  "4x-6y+2",
  "2a=2*(2x-3y+1)=4x-6y+2",
  [
    ["4x-3y+1", "The multiplier applies to all three terms."],
    ["4x-6y+1", "The last constant also needs multiplication."],
  ],
  "No term inside the parentheses is exempt.",
);
q(
  "coefficient-6",
  "coefficient",
  ["a=x+y"],
  "za",
  "zx+zy",
  "za=z*(x+y)=zx+zy",
  [["zx+y", "The variable factor z multiplies y too."]],
  "The distributive law applies to symbolic factors.",
);
q(
  "coefficient-7",
  "coefficient",
  ["a=2x+4"],
  "a/2",
  "x+2",
  "a/2=(2x+4)/2=x+2",
  [
    ["x+4", "Division by 2 applies to the whole numerator."],
    ["2x+2", "Both terms are divided by 2."],
  ],
  "Dividing a sum by a constant is distributing a factor of 1/2.",
);
q(
  "coefficient-8",
  "coefficient",
  ["a=4x-6"],
  "(-1/2)*a",
  "-2x+3",
  "(-1/2)*a=(-1/2)*(4x-6)=-2x+3",
  [["-2x-3", "The negative factor flips the sign of the negative constant."]],
  "Distribute the fractional coefficient and track both signs.",
);
q(
  "coefficient-9",
  "coefficient",
  ["a=x+2"],
  "3a-2x",
  "x+6",
  "3a-2x=3*(x+2)-2x=3x+6-2x=x+6",
  [["x+2", "The constant was not multiplied by 3."]],
  "Expand the replacement before combining like terms.",
);
q(
  "group-1",
  "group",
  ["a=x+1"],
  "a^2",
  "(x+1)^2",
  "a^2=(x+1)^2",
  [
    ["x+1", "You squared only the last term or omitted the power."],
    ["x^2+1", "A square of a sum is not the sum of squares."],
  ],
  "Replace the entire variable with one parenthesized expression.",
);
q(
  "group-2",
  "group",
  ["a=x-1"],
  "1/a",
  "1/(x-1)",
  "1/a=1/(x-1)",
  [["1/x-1", "The denominator is the entire expression x-1."]],
  "A denominator is a single grouped expression.",
  "x!=1",
);
q(
  "group-3",
  "group",
  ["a=x+1"],
  "2-a",
  "1-x",
  "2-a=2-(x+1)=1-x",
  [["3-x", "Without parentheses, the +1 was left unchanged."]],
  "Insert parentheses before applying subtraction.",
);
q(
  "group-4",
  "group",
  ["a=2x"],
  "1/a",
  "1/(2x)",
  "1/a=1/(2x)",
  [["x/2", "The x belongs in the denominator, not the numerator."]],
  "Both factors of the replacement stay below the fraction bar.",
  "x!=0",
);
q(
  "group-5",
  "group",
  ["a=2x-1"],
  "a/3",
  "(2x-1)/3",
  "a/3=(2x-1)/3",
  [["2x-1/3", "Only the last term was divided."]],
  "The fraction bar groups its entire numerator.",
);
q(
  "group-6",
  "group",
  ["a=x-3"],
  "3+a^2",
  "3+(x-3)^2",
  "3+a^2=3+(x-3)^2",
  [
    ["3+x-9", "The square acts on the entire replacement."],
    ["3+x^2-9", "Do not distribute a square over a difference."],
  ],
  "Keep the outer addition separate from the squared group.",
);
q(
  "group-7",
  "group",
  ["a=x+1"],
  "(a-2)^2",
  "(x-1)^2",
  "(a-2)^2=((x+1)-2)^2=(x-1)^2",
  [
    ["x^2+1", "The outer square includes the subtraction by 2."],
    ["x^2-1", "The square is not a difference of squares."],
  ],
  "Resolve the replacement inside the outer parentheses.",
);
q(
  "group-8",
  "group",
  ["a=x-1", "b=2x+1"],
  "a/b",
  "(x-1)/(2x+1)",
  "a/b=(x-1)/(2x+1)",
  [
    [
      "x-1/(2x)+1",
      "Both the numerator and denominator must retain their groups.",
    ],
  ],
  "Treat each variable as a complete expression.",
  "x!=-1/2",
);
q(
  "group-9",
  "group",
  ["a=-x"],
  "-a^2",
  "-x^2",
  "-a^2=-((-x)^2)=-x^2",
  [["x^2", "The outer negative is separate from the squared replacement."]],
  "Preserve the outer minus and the power scope.",
);
q(
  "square-1",
  "square",
  ["a=x+1"],
  "a^2",
  "x^2+2x+1",
  "a^2=(x+1)^2=x^2+2x+1",
  [["x^2+1", "The middle term 2x is missing."]],
  "A square of a sum contains a cross term.",
);
q(
  "square-2",
  "square",
  ["a=x-2"],
  "a^2",
  "x^2-4x+4",
  "a^2=(x-2)^2=x^2-4x+4",
  [
    ["x^2-4", "A squared difference is not a difference of squares."],
    ["x^2+4", "The cross term is missing."],
    ["x^2+4x+4", "The cross term has a negative sign."],
  ],
  "Use (u-v)^2 = u^2 - 2uv + v^2.",
);
q(
  "square-3",
  "square",
  ["a=2x"],
  "a^2",
  "4x^2",
  "a^2=(2x)^2=4x^2",
  [["2x^2", "The coefficient must be squared too."]],
  "Square each factor in a product.",
);
q(
  "square-4",
  "square",
  ["a=-3x"],
  "a^2",
  "9x^2",
  "a^2=(-3x)^2=9x^2",
  [
    ["-9x^2", "The negative coefficient is squared."],
    ["3x^2", "The coefficient magnitude must also be squared."],
  ],
  "The entire negative monomial is the base.",
);
q(
  "square-5",
  "square",
  ["a=xy"],
  "a^2",
  "x^2*y^2",
  "a^2=(xy)^2=x^2*y^2",
  [["x*y^2", "The exponent applies to both factors."]],
  "A power distributes over multiplication, not addition.",
);
q(
  "square-6",
  "square",
  ["a=x/y"],
  "a^2",
  "x^2/y^2",
  "a^2=(x/y)^2=x^2/y^2",
  [["x^2/y", "The denominator must also be squared."]],
  "Square the numerator and denominator.",
  "y!=0",
);
q(
  "square-7",
  "square",
  ["a=x+2"],
  "-a^2",
  "-x^2-4x-4",
  "-a^2=-(x+2)^2=-(x^2+4x+4)=-x^2-4x-4",
  [
    ["x^2+4x+4", "The outer minus must remain outside the square."],
    ["-x^2+4x+4", "Distribute the negative over all expanded terms."],
  ],
  "Expand the square, then negate every term.",
);
q(
  "square-8",
  "square",
  ["a=x-1"],
  "a^3",
  "x^3-3x^2+3x-1",
  "a^3=(x-1)^3=x^3-3x^2+3x-1",
  [
    ["x^3-1", "A cube does not distribute over subtraction."],
    ["x^3-3x^2-3x-1", "The third term of the expansion is positive."],
  ],
  "Multiply the binomial three times or use the cube identity.",
);
q(
  "product-1",
  "product",
  ["a=x+1", "b=x-1"],
  "ab",
  "x^2-1",
  "ab=(x+1)*(x-1)=x^2-x+x-1=x^2-1",
  [
    ["x^2+1", "The constants multiply to -1."],
    ["x^2-2x-1", "The cross terms cancel."],
  ],
  "Every term multiplies every other term.",
);
q(
  "product-2",
  "product",
  ["a=x+1", "b=x+2"],
  "ab",
  "x^2+3x+2",
  "ab=(x+1)*(x+2)=x^2+2x+x+2=x^2+3x+2",
  [
    ["x^2+2", "The two cross terms are missing."],
    ["x^2+2x+2", "You missed one cross product."],
  ],
  "Include all four products.",
);
q(
  "product-3",
  "product",
  ["a=2x-1", "b=x+3"],
  "ab",
  "2x^2+5x-3",
  "ab=(2x-1)*(x+3)=2x^2+6x-x-3=2x^2+5x-3",
  [
    ["2x^2+6x-3", "You omitted the product -1 times x."],
    ["2x^2+7x-3", "The cross product -1 times x is negative."],
  ],
  "Distribute both terms of the first factor.",
);
q(
  "product-4",
  "product",
  ["a=-x+2", "b=x-2"],
  "ab",
  "-x^2+4x-4",
  "ab=(-x+2)*(x-2)=-x^2+2x+2x-4=-x^2+4x-4",
  [["-x^2-4", "Both cross terms are positive."]],
  "Track signs of each of the four products.",
);
q(
  "product-5",
  "product",
  ["a=x+y", "b=z-1"],
  "ab",
  "xz-x+yz-y",
  "ab=(x+y)*(z-1)=xz-x+yz-y",
  [
    ["xz-y", "Only two of the four products were included."],
    ["xz+x+yz+y", "Each multiplication by -1 changes the sign."],
  ],
  "The distributive rule works with any variables.",
);
q(
  "product-6",
  "product",
  ["a=x-1", "b=x+2"],
  "-ab",
  "-x^2-x+2",
  "-ab=-((x-1)*(x+2))=-(x^2+x-2)=-x^2-x+2",
  [["-x^2+x-2", "The outer negative must change all terms."]],
  "Expand the product, then distribute the outer minus.",
);
q(
  "product-7",
  "product",
  ["a=2x", "b=x-3"],
  "a*b",
  "2x^2-6x",
  "a*b=2x*(x-3)=2x^2-6x",
  [
    ["2x^2-3", "The second term also receives the factor 2x."],
    ["2x^2-6", "The second product includes x."],
  ],
  "Multiply coefficients and variable factors.",
);
q(
  "product-8",
  "product",
  ["a=x+1", "b=x-1"],
  "(a+b)*(a-b)",
  "4x",
  "(a+b)*(a-b)=((x+1)+(x-1))*((x+1)-(x-1))=2x*2=4x",
  [
    ["0", "The second group is 2, not zero."],
    ["4x^2", "The second group is the constant 2."],
  ],
  "Simplify each factor separately before multiplying.",
);
q(
  "fraction-1",
  "fraction",
  ["a=x+2"],
  "a/2",
  "x/2+1",
  "a/2=(x+2)/2=x/2+1",
  [["x+1", "The x term also needs division by 2."]],
  "The fraction bar divides the entire numerator.",
);
q(
  "fraction-2",
  "fraction",
  ["a=x+1"],
  "x/a",
  "x/(x+1)",
  "x/a=x/(x+1)",
  [
    ["1", "Terms inside sums cannot be canceled."],
    ["1/(1+1)", "Cancellation only applies to common factors."],
  ],
  "Cancel common factors, never isolated terms of a sum.",
  "x!=-1",
);
q(
  "fraction-3",
  "fraction",
  ["a=1/2"],
  "1/a",
  "2",
  "1/a=1/(1/2)=2",
  [["1/2", "The reciprocal of a fraction reverses numerator and denominator."]],
  "Dividing by a fraction means multiplying by its reciprocal.",
);
q(
  "fraction-4",
  "fraction",
  ["a=x+y"],
  "1/a",
  "1/(x+y)",
  "1/a=1/(x+y)",
  [["1/x+1/y", "Reciprocals do not distribute over addition."]],
  "The denominator remains a single sum.",
  "x+y!=0",
);
q(
  "fraction-5",
  "fraction",
  ["a=2x+2"],
  "a/2",
  "x+1",
  "a/2=(2x+2)/2=x+1",
  [["x+2", "Both terms must be divided by 2."]],
  "Factor or distribute division across the numerator.",
);
q(
  "fraction-6",
  "fraction",
  ["a=-6", "b=-2"],
  "a/b",
  "3",
  "a/b=(-6)/(-2)=3",
  [["-3", "A negative divided by a negative is positive."]],
  "Track both signs in the quotient.",
);
q(
  "fraction-7",
  "fraction",
  ["x=0"],
  "5/x",
  "undefined",
  "5/x=5/0=undefined",
  [["0", "Division by zero is undefined, even with a nonzero numerator."]],
  "There is no real number equal to 5/0.",
);
q(
  "fraction-8",
  "fraction",
  ["x=0"],
  "x/5",
  "0",
  "x/5=0/5=0",
  [],
  "A zero numerator is allowed when the denominator is nonzero.",
);
q(
  "fraction-9",
  "fraction",
  ["x=2"],
  "(x-2)/(x-2)",
  "undefined",
  "(x-2)/(x-2)=(2-2)/(2-2)=0/0=undefined",
  [
    ["1", "Cancellation of a common factor requires it to be nonzero."],
    ["0", "0/0 is undefined."],
  ],
  "Check the denominator at the original given value before canceling.",
);
q(
  "fraction-10",
  "fraction",
  ["a=x^2-1"],
  "a/(x-1)",
  "x+1",
  "a/(x-1)=(x^2-1)/(x-1)=((x-1)*(x+1))/(x-1)=x+1",
  [["x-1", "The remaining factor after cancellation is x+1."]],
  "Factor the numerator and cancel only the common nonzero factor.",
  "x!=1",
);
q(
  "fraction-11",
  "fraction",
  ["a=3/4", "b=-2/3"],
  "a/b",
  "-9/8",
  "a/b=(3/4)/(-2/3)=(3/4)*(-3/2)=-9/8",
  [
    [
      "-1/2",
      "You multiplied the two fractions rather than using the reciprocal of b.",
    ],
    ["9/8", "The divisor is negative."],
  ],
  "Invert the divisor, not the dividend.",
);
q(
  "chain-1",
  "chain",
  ["a=b+1", "b=x-2"],
  "a",
  "x-1",
  "a=b+1=(x-2)+1=x-1",
  [["x-3", "The +1 is added to the substituted expression."]],
  "Resolve b first, then substitute into a.",
);
q(
  "chain-2",
  "chain",
  ["a=2b", "b=x-1"],
  "a",
  "2x-2",
  "a=2b=2*(x-1)=2x-2",
  [["2x-1", "The factor 2 multiplies the entire replacement."]],
  "Nested substitution still requires parentheses.",
);
q(
  "chain-3",
  "chain",
  ["a=-b", "b=1-x"],
  "a",
  "x-1",
  "a=-b=-(1-x)=x-1",
  [["-1-x", "Negate both terms of b."]],
  "Substitute b, then distribute the minus.",
);
q(
  "chain-4",
  "chain",
  ["a=b^2", "b=x-1"],
  "a",
  "x^2-2x+1",
  "a=b^2=(x-1)^2=x^2-2x+1",
  [
    ["x^2-1", "The square of a difference contains a cross term."],
    ["x^2+1", "The middle term is missing."],
  ],
  "The dependency b is the entire base of the square.",
);
q(
  "chain-5",
  "chain",
  ["a=1-b", "b=1-x"],
  "a",
  "x",
  "a=1-b=1-(1-x)=1-1+x=x",
  [["-x", "The minus before b changes -x to +x."]],
  "Subtract the entire expression b.",
);
q(
  "chain-6",
  "chain",
  ["a=2b-1", "b=3c+2", "c=-1"],
  "a",
  "-3",
  "b=3*(-1)+2=-1; a=2*(-1)-1=-3",
  [["1", "Check the sign of b before multiplying by 2."]],
  "Resolve the deepest dependency first, then move outward.",
);
q(
  "chain-7",
  "chain",
  ["a=b-c", "b=x+2", "c=2x-1"],
  "a",
  "3-x",
  "a=(x+2)-(2x-1)=x+2-2x+1=3-x",
  [["1-x", "The -1 inside c becomes +1."]],
  "Preserve both groups when substituting two dependencies.",
);
q(
  "chain-8",
  "chain",
  ["a=1/b", "b=x+1", "x=1"],
  "a",
  "1/2",
  "b=1+1=2; a=1/2",
  [
    ["2", "The final operation is the reciprocal of b."],
    ["1", "Resolve x inside b first."],
  ],
  "Evaluate b before forming the reciprocal.",
);
q(
  "chain-9",
  "chain",
  ["a=b+c", "b=2x-1", "c=1-x"],
  "a^2",
  "x^2",
  "a=(2x-1)+(1-x)=x; a^2=x^2",
  [["2x^2", "The constants cancel and 2x-x=x."]],
  "Simplify the dependent variable before applying the outer operation.",
);
q(
  "absolute-1",
  "absolute",
  ["x=-4"],
  "abs(x)",
  "4",
  "abs(x)=abs(-4)=4",
  [["-4", "Absolute value is nonnegative."]],
  "Absolute value measures distance from zero.",
);
q(
  "absolute-2",
  "absolute",
  ["x=-4"],
  "-abs(x)",
  "-4",
  "-abs(x)=-abs(-4)=-4",
  [["4", "The negative sign is outside the absolute value."]],
  "Evaluate the absolute value, then take its opposite.",
);
q(
  "absolute-3",
  "absolute",
  ["x=-5"],
  "sqrt(x^2)",
  "5",
  "sqrt(x^2)=sqrt((-5)^2)=sqrt(25)=5",
  [["-5", "The principal square root is nonnegative."]],
  "The square root of x squared equals the absolute value of x.",
);
q(
  "absolute-4",
  "absolute",
  ["x=-3"],
  "(sqrt(x))^2",
  "undefined",
  "(sqrt(x))^2=(sqrt(-3))^2=undefined",
  [
    ["-3", "The inner square root is not defined over the real numbers."],
    ["3", "A later square cannot repair an undefined real square root."],
  ],
  "The inner operation must be defined before the outer operation.",
  "Work over the real numbers.",
);
q(
  "absolute-5",
  "absolute",
  ["x=-2"],
  "abs(x-3)",
  "5",
  "abs(x-3)=abs(-2-3)=abs(-5)=5",
  [
    ["-5", "The result of the absolute value must be nonnegative."],
    ["-1", "The absolute value acts on the whole difference."],
  ],
  "Evaluate the entire argument before taking its absolute value.",
);
q(
  "absolute-6",
  "absolute",
  ["x=-2"],
  "abs(x)+3",
  "5",
  "abs(x)+3=abs(-2)+3=2+3=5",
  [["1", "Only x is inside the absolute value, not x+3."]],
  "Respect the boundary of the absolute-value bars.",
);
q(
  "absolute-7",
  "absolute",
  ["a=-3", "b=4"],
  "sqrt(a^2+b^2)",
  "5",
  "sqrt(a^2+b^2)=sqrt((-3)^2+4^2)=sqrt(25)=5",
  [
    ["1", "A square root does not distribute over a sum."],
    [
      "7",
      "Adding absolute values is not the same as taking the square root of the sum of squares.",
    ],
  ],
  "Add the squares first, then take the principal square root.",
);
q(
  "absolute-8",
  "absolute",
  ["x=-3"],
  "sqrt(4x^2)",
  "6",
  "sqrt(4x^2)=sqrt(4*(-3)^2)=sqrt(36)=6",
  [["-6", "The principal square root is always nonnegative."]],
  "Evaluate the square and the factor under the radical.",
);
q(
  "mixed-1",
  "mixed",
  ["x=-2"],
  "-2x^2-3x+1",
  "-1",
  "-2x^2-3x+1=-2*(-2)^2-3*(-2)+1=-8+6+1=-1",
  [
    ["15", "The negative coefficient is outside the square."],
    ["-13", "The second term subtracts a negative product."],
  ],
  "Substitute every x, then follow precedence and sign rules.",
);
q(
  "mixed-2",
  "mixed",
  ["a=x-2", "b=1-x"],
  "2a-3b",
  "5x-7",
  "2a-3b=2*(x-2)-3*(1-x)=2x-4-3+3x=5x-7",
  [
    ["-x-7", "The factor -3 times -x gives +3x."],
    ["5x-5", "Both constant terms need their full coefficients."],
  ],
  "Distribute each signed coefficient, then collect like terms.",
);
q(
  "mixed-3",
  "mixed",
  ["a=x+1", "b=x-1"],
  "a^2-b^2",
  "4x",
  "a^2-b^2=(x+1)^2-(x-1)^2=x^2+2x+1-(x^2-2x+1)=4x",
  [
    [
      "0",
      "The cross terms do not cancel when the second square is subtracted.",
    ],
    ["4x+2", "The entire second square is subtracted, including its constant."],
  ],
  "Expand both squares and distribute the subtraction over the second.",
);
q(
  "mixed-4",
  "mixed",
  ["a=2x-1", "x=-2"],
  "-a^2+a",
  "-30",
  "a=2*(-2)-1=-5; -a^2+a=-((-5)^2)+(-5)=-30",
  [
    ["20", "The outer minus is outside the square."],
    ["-20", "The final a is negative."],
  ],
  "Evaluate the dependency once, then use its signed value twice.",
);
q(
  "mixed-5",
  "mixed",
  ["a=x-1", "b=x+1"],
  "(a-b)^2",
  "4",
  "(a-b)^2=((x-1)-(x+1))^2=(-2)^2=4",
  [
    ["0", "The +1 in b becomes -1 when subtracting b."],
    ["-4", "The square includes the entire negative base."],
  ],
  "Distribute the inner subtraction before squaring.",
);
q(
  "mixed-6",
  "mixed",
  ["a=x+2", "b=2x+4"],
  "a/b",
  "1/2",
  "a/b=(x+2)/(2x+4)=(x+2)/(2*(x+2))=1/2",
  [
    ["1", "The denominator has an extra factor of 2."],
    ["2", "The remaining 2 is in the denominator."],
  ],
  "Factor before canceling, and preserve the original nonzero condition.",
  "x!=-2",
);
q(
  "mixed-7",
  "mixed",
  ["a=-x+1", "b=x-2", "x=-1"],
  "a-b^2",
  "-7",
  "a=-(-1)+1=2; b=-1-2=-3; a-b^2=2-(-3)^2=-7",
  [["11", "The minus before b squared is not squared."]],
  "Evaluate both dependencies and apply power before subtraction.",
);
q(
  "mixed-8",
  "mixed",
  ["a=x-3", "b=2-x"],
  "-(2a-b)",
  "8-3x",
  "-(2a-b)=-(2*(x-3)-(2-x))=-(3x-8)=8-3x",
  [
    ["-3x-8", "The outer minus changes the constant sign."],
    ["8-x", "The subtraction of b changes -x to +x."],
  ],
  "Apply distribution inside the group before the outer negation.",
);
q(
  "mixed-9",
  "mixed",
  ["x=-2", "y=-3"],
  "(x-y)^2-x^2",
  "-3",
  "(x-y)^2-x^2=((-2)-(-3))^2-(-2)^2=1-4=-3",
  [
    [
      "21",
      "Subtract y as a negative value, rather than adding its magnitude with the wrong sign.",
    ],
    ["5", "The last square is subtracted."],
  ],
  "Keep both negative values grouped and square each specified base.",
);
q(
  "mixed-10",
  "mixed",
  ["a=x+1", "b=1-x"],
  "(a+b)/(a-b)",
  "1/x",
  "(a+b)/(a-b)=((x+1)+(1-x))/((x+1)-(1-x))=2/(2x)=1/x",
  [
    ["x", "The surviving x factor is in the denominator."],
    [
      "undefined",
      "The denominator simplifies to 2x, not zero on the stated domain.",
    ],
  ],
  "Simplify numerator and denominator separately, checking the domain.",
  "x!=0",
);

export { CATEGORIES, BANK };
