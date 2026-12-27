/** Old address. The request form now confirms on its own last step. */
export default function ProjectSubmitted() { return null; }
export const getServerSideProps = async () => ({ redirect: { destination: '/app/pros', permanent: false } });
