import { program } from 'commander';
import { PublicKey } from '@solana/web3.js';
import {
  changeAdmin,
  getGlobalInfo,
  initProject,
  initializeUserPool,
  lockPnft,
  setClusterConfig,
  unlockPnft,
  getUserInfo,
  getAllDeposits,
  claimReward,
  restakePnft,
} from './scripts';

// program.version('0.0.1');

programCommand('status')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  .action(async (directory, cmd) => {
    const { env, keypair, rpc } = cmd.opts();

    console.log('Solana Cluster:', env);
    console.log('Keypair Path:', keypair);
    console.log('RPC URL:', rpc);
    await setClusterConfig(env, keypair, rpc);

    console.log(await getGlobalInfo());
  });

programCommand('init')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  .action(async (directory, cmd) => {
    const { env, keypair, rpc } = cmd.opts();

    console.log('Solana Cluster:', env);
    console.log('Keypair Path:', keypair);
    console.log('RPC URL:', rpc);

    await setClusterConfig(env, keypair, rpc);

    await initProject();
  });

programCommand('change-admin')
  .requiredOption('-a, --new_admin <string>', 'new admin address')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  .action(async (directory, cmd) => {
    const { env, keypair, rpc, new_admin } = cmd.opts();

    console.log('Solana Cluster:', env);
    console.log('Keypair Path:', keypair);
    console.log('RPC URL:', rpc);
    await setClusterConfig(env, keypair, rpc);

    //  update global info
    await changeAdmin(new_admin);
  });

programCommand('lock')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  .requiredOption('-m, --mint <string>')
  .requiredOption('-p, --period <number>')
  .action(async (directory, cmd) => {
    const { env, keypair, rpc, mint, period } = cmd.opts();

    console.log('Solana Cluster:', env);
    console.log('Keypair Path:', keypair);
    console.log('RPC URL:', rpc);

    await setClusterConfig(env, keypair, rpc);

    await lockPnft(new PublicKey(mint), Number(period));
  });

programCommand('unlock')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  .requiredOption('-m, --mint <string>')
  .option('-o, --owner <string>') // nft owner address if force unstaking from admin
  .action(async (directory, cmd) => {
    const { env, keypair, rpc, mint, owner } = cmd.opts();

    console.log('Solana Cluster:', env);
    console.log('Keypair Path:', keypair);
    console.log('RPC URL:', rpc);

    await setClusterConfig(env, keypair, rpc);

    await unlockPnft(
      new PublicKey(mint),
      !owner ? undefined : new PublicKey(owner)
    );
  });

programCommand('restake')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  .requiredOption('-m, --mint <string>')
  .requiredOption('-p, --period <number>')
  .action(async (directory, cmd) => {
    const { env, keypair, rpc, mint, period } = cmd.opts();

    console.log('Solana Cluster:', env);
    console.log('Keypair Path:', keypair);
    console.log('RPC URL:', rpc);

    await setClusterConfig(env, keypair, rpc);

    await restakePnft(new PublicKey(mint), Number(period));
  });

programCommand('claim')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  .requiredOption('-m, --mint <string>')
  .action(async (directory, cmd) => {
    const { env, keypair, rpc, mint, owner } = cmd.opts();

    console.log('Solana Cluster:', env);
    console.log('Keypair Path:', keypair);
    console.log('RPC URL:', rpc);

    await setClusterConfig(env, keypair, rpc);

    await claimReward(
      new PublicKey(mint),
    );
  });

programCommand('user-status')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  .requiredOption('-a, --user_address <string>')
  .action(async (directory, cmd) => {
    const { env, keypair, rpc, user_address } = cmd.opts();

    console.log('Solana Cluster:', env);
    console.log('Keypair Path:', keypair);
    console.log('RPC URL:', rpc);

    await setClusterConfig(env, keypair, rpc);

    await getUserInfo(new PublicKey(user_address));
  });

programCommand('get-deposits')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  .requiredOption('-a, --user_address <string>')
  .action(async (directory, cmd) => {
    const { env, keypair, rpc, user_address } = cmd.opts();

    console.log('Solana Cluster:', env);
    console.log('Keypair Path:', keypair);
    console.log('RPC URL:', rpc);

    await setClusterConfig(env, keypair, rpc);

    await getAllDeposits({ owner: new PublicKey(user_address) });
  });

programCommand('init-user')
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  .action(async (directory, cmd) => {
    const { env, keypair, rpc } = cmd.opts();

    console.log('Solana Cluster:', env);
    console.log('Keypair Path:', keypair);
    console.log('RPC URL:', rpc);

    await setClusterConfig(env, keypair, rpc);

    await initializeUserPool();
  });

function programCommand(name: string) {
  return (
    program
      .command(name)
      .option('-e, --env <string>', 'Solana cluster env name', 'mainnet-beta') //mainnet-beta, testnet, devnet
      .option(
        '-r, --rpc <string>',
        'Solana cluster RPC name',
        'https://devnet.helius-rpc.com/?api-key=44b7171f-7de7-4e68-9d08-eff1ef7529bd'
        // 'https://flashy-cosmological-pallet.solana-mainnet.quiknode.pro/86e2f4bc350a6fb8dbcb110df4d030a205455f70/'
      )
      // .option('-r, --rpc <string>', 'Solana cluster RPC name', 'https://mainnet.helius-rpc.com/?api-key=99c6d984-537e-4569-955b-5e4703b73c0d')
      .option(
        '-k, --keypair <string>',
        'Solana wallet Keypair Path',
        './deploy.json'
      )
  );
}

program.parse(process.argv);

/*

yarn script init
yarn script change-admin -n J9ja5QkewwMi9kG6JkCNxfLK9CoDGk3F4hZTNKQaKZe3
yarn script lock -m BV3bvkBqVawTghH4uCaba3MGgYs63XyxwX9CeULwvmKG

https://solana-mainnet.g.alchemy.com/v2/wsOJ8IVuGPfyljRfcZjpLrsVQu0_of-j

yarn script unlock -m AXXfo3sggcMLNvz3zRS2wJz8xy78DFbxmgcsUYkM5TzQ -k ../key/G2.json

yarn script user-status -a G2sc5mU3eLRkbRupnupzB3NTzZ85bnc9L1ReAre9dzFU
yarn script user-status -a 4EjZ4sGnvfLbW89AAzSehob7Rmkym7vCH3SMcThSx9q1

yarn script get-users
yarn script status

*/
